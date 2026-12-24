import { useEffect, useState } from 'react';
import { readWindows } from './forms';
import { repairError, type RepairFormMode, type RepairPortalJob } from './models';
import { loadRepairPortal, performRepairAction, submitRepairCompletion } from './repairRepository';
import { useRepairScope } from './useRepairScope';

export function useRepairPortalViewModel(token: string) {
  const [job, setJob] = useState<RepairPortalJob | null>(null), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false), [mode, setMode] = useState<RepairFormMode>('');
  const [authorized, setAuthorized] = useState(false);
  const scope = useRepairScope(token);
  async function refresh() {
    if (scope.pending) return;
    const revision = ++scope.revision;
    try { const next = await loadRepairPortal(token); if (scope.active && scope.revision === revision) { setJob(next); setError(''); } }
    catch (e) { if (scope.active && scope.revision === revision) setError(repairError(e, 'Could not load repair.')); }
  }
  useEffect(() => { setJob(null); setError(''); setNotice(''); setMode(''); setAuthorized(false); setBusy(false); refresh(); }, [token, scope]);
  async function run(operation: (current: RepairPortalJob) => Promise<RepairPortalJob>, success = 'Your update has been saved.') {
    if (!job || scope.pending) return;
    scope.pending = true; scope.revision++; setBusy(true); setError(''); setNotice('');
    try {
      const next = await operation(job);
      if (scope.active) { setJob(next); setMode(''); setAuthorized(false); setNotice(success); }
    } catch (e) { if (scope.active) setError(repairError(e, 'Could not save.')); }
    finally { scope.pending = false; if (scope.active) setBusy(false); }
  }
  const act = (action: string, payload: Record<string, unknown> = {}) => run(
    current => performRepairAction(token, current.version, action, payload),
    action === 'cannot_access' && payload.authorizeUnattended !== true ? 'Cancellation recorded. The vendor will be notified immediately.' : 'Your update has been saved.',
  );
  const submitWindows = (form: FormData) => run(current => performRepairAction(token, current.version, mode === 'propose' ? 'propose' : 'availability', { windows: readWindows(form), consent: form.get('consent') === 'on' }));
  const bookUnattended = (form: FormData) => run(current => performRepairAction(token, current.version, 'book_unattended', { start: new Date(String(form.get('start'))).toISOString(), end: new Date(String(form.get('end'))).toISOString() }));
  const completion = (form: FormData) => run(current => submitRepairCompletion(token, current.version, form.get('photo') as File, String(form.get('summary') || '')));
  const tenant = job?.role === 'tenant', vendor = job?.role === 'vendor';
  return { job, error, notice, busy, mode, setMode, authorized, setAuthorized, refresh, act, submitWindows, bookUnattended, completion, tenant, vendor,
    scheduling: Boolean(job && ['dispatching', 'rebooking', 'awaiting_tenant_availability'].includes(job.status)),
    // These are display affordances only; the server revalidates notice and callback eligibility.
    bookableWindows: (job?.windows || []).map(w => ({ ...w, unavailable: Date.parse(w.start) < Date.now() + 86400000 })),
    canReopen: Boolean(tenant && job?.status === 'closed_no_response' && job.closedAt && Date.now() <= Date.parse(job.closedAt) + 7 * 86400000),
    needsOwnerReview: Boolean(job && ['owner_review', 'callback_disputed'].includes(job.status)),
  };
}
