import { useEffect, useState } from 'react';
import type { TenantRequest } from '../types';
import { repairError, repairTrades, type DeliveryProblem, type OwnerRepairJob } from './models';
import { approveRepairDispatch, loadOwnerRepair, loadRepairPhoto } from './repairRepository';
import { useRepairScope } from './useRepairScope';

export function useRepairOwnerViewModel(request: TenantRequest) {
  const integrationPaused = import.meta.env.VITE_REPAIR_AUTOMATION_PAUSED !== 'false';
  const [job, setJob] = useState<OwnerRepairJob | null>(null), [outbox, setOutbox] = useState<DeliveryProblem[]>([]);
  const [photoUrl, setPhotoUrl] = useState('');
  const [trade, setTrade] = useState(repairTrades[0]), [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [loading, setLoading] = useState(true);
  const scope = useRepairScope(request.id);
  useEffect(() => {
    setJob(null); setOutbox([]); setPhotoUrl(''); setMessage(''); setLoading(true); setBusy(false);
    let fetching = false;
    async function load() {
      if (fetching || scope.pending) return;
      fetching = true; const revision = ++scope.revision;
      try {
        const result = await loadOwnerRepair(request.id);
        if (scope.active && scope.revision === revision) { setJob(result.job); setOutbox(result.outbox); }
      } catch (e) { if (scope.active && scope.revision === revision) setMessage(repairError(e, 'Repair coordination could not be loaded.')); }
      finally { fetching = false; if (scope.active && scope.revision === revision) setLoading(false); }
    }
    load();
    // Refresh display data only. Repair deadlines and transitions run on the backend.
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [request.id, scope]);
  async function approve() {
    if (scope.pending) return;
    scope.pending = true; scope.revision++; setBusy(true); setMessage('');
    try {
      const result = await approveRepairDispatch(request.id, trade);
      if (scope.active) { setJob(result.job); setOutbox(result.outbox); setMessage('Dispatch approved. The backend will contact your first preferred vendor.'); }
    } catch (e) { if (scope.active) setMessage(repairError(e, 'Could not approve dispatch.')); }
    finally { scope.pending = false; if (scope.active) { setBusy(false); setLoading(false); } }
  }
  async function viewPhoto() {
    if (!job?.state.completion) return;
    try { const url = await loadRepairPhoto(job.state.completion.photoPath); if (scope.active) setPhotoUrl(url); }
    catch (e) { if (scope.active) setMessage(repairError(e, 'Could not load photo.')); }
  }
  return { job, outbox, photoUrl, trades: repairTrades, trade, setTrade, busy, message, loading, approve, viewPhoto, integrationPaused,
    needsOwnerReview: Boolean(job && ['owner_review', 'callback_disputed'].includes(job.state.status)),
    canApprove: !integrationPaused && !loading && !busy && !job && request.urgency !== 'high' && Boolean(request.autoBookingConsent) && request.status !== 'resolved',
  };
}
