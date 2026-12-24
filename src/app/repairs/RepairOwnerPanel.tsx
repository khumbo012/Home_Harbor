import React from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '../components/home-harbor-ui';
import { labelWindow, statusLabels } from './api';
import { repairInput } from './AvailabilityFields';
import type { TenantRequest } from '../types';
import { useRepairSettingsViewModel } from './useRepairSettingsViewModel';
import { useRepairOwnerViewModel } from './useRepairOwnerViewModel';
import { RepairTimeline } from './RepairTimeline';

export function RepairSettings({ propertyId }: { propertyId: string }) {
  const { trades, trade, setTrade, vendors, timezone, setTimezone, access, setAccess, phone, setPhone, message, busy, loading, save, move, updateVendor, removeVendor, addVendor } = useRepairSettingsViewModel(propertyId);
  return <details className="border-t border-border py-4"><summary className="min-h-11 cursor-pointer text-sm font-semibold">Repair coordination · Vendor preferences</summary>
    <form onSubmit={event => { event.preventDefault(); void save(); }} className="mt-3 space-y-4">
      <label className="block text-sm">Trade<select value={trade} disabled={busy} onChange={e => setTrade(e.target.value)} className={`${repairInput} mt-1`}>{trades.map(t => <option key={t}>{t}</option>)}</select></label>
      {loading ? <p role="status" className="text-sm text-muted-foreground">Loading preferences…</p> : <>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Property timezone<input required value={timezone} onChange={e => setTimezone(e.target.value)} className={`${repairInput} mt-1`} placeholder="America/New_York" /></label>
          <label className="text-sm">Owner SMS number<input type="tel" required value={phone} onChange={e => setPhone(e.target.value)} className={`${repairInput} mt-1`} placeholder="+15551234567" /></label></div>
        <label className="block text-sm">Unattended-entry instructions (optional)<textarea value={access} onChange={e => setAccess(e.target.value)} className={`${repairInput} mt-1`} rows={2} /><span className="text-xs text-muted-foreground">Shared with the assigned vendor only after explicit tenant authorization. These settings apply across trades for this property.</span></label>
        <ol className="space-y-3">{vendors.map((v, i) => <li key={v.id} className="border-b border-border pb-3"><p className="mb-2 text-xs font-semibold">Preferred vendor #{i + 1}</p>
          <div className="grid gap-2 sm:grid-cols-2"><input required aria-label={`Vendor ${i + 1} name`} placeholder="Vendor name" className={repairInput} value={v.name} onChange={e => updateVendor(v.id, { name: e.target.value })} /><input type="tel" required aria-label={`Vendor ${i + 1} phone`} placeholder="+15551234567" className={repairInput} value={v.phone} onChange={e => updateVendor(v.id, { phone: e.target.value })} /></div>
          <div className="mt-1 flex gap-1">{i > 0 && <button type="button" title="Move up" aria-label="Move vendor up" className="min-h-11 min-w-11" onClick={() => move(i, -1)}><ArrowUp className="mx-auto h-4 w-4" /></button>}{i < vendors.length - 1 && <button type="button" title="Move down" aria-label="Move vendor down" className="min-h-11 min-w-11" onClick={() => move(i, 1)}><ArrowDown className="mx-auto h-4 w-4" /></button>}<button type="button" title="Remove vendor" aria-label="Remove vendor" className="min-h-11 min-w-11" onClick={() => removeVendor(v.id)}><Trash2 className="mx-auto h-4 w-4" /></button></div>
        </li>)}</ol>
        <button type="button" className="flex min-h-11 items-center gap-2 text-sm text-primary" onClick={addVendor}><Plus className="h-4 w-4" />Add preferred vendor</button>
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save preferences'}</Button>
      </>}
      {message && <p role="status" className="text-sm text-foreground">{message}</p>}
    </form>
  </details>;
}

export function RepairOwnerPanel({ request }: { request: TenantRequest }) {
  const { job, outbox, photoUrl, trades, trade, setTrade, busy, message, loading, approve, viewPhoto, needsOwnerReview, canApprove, integrationPaused } = useRepairOwnerViewModel(request);
  return <section className="mt-4 space-y-3 border-t border-border pt-4"><h3 className="text-sm font-semibold">Repair coordination</h3>
    {integrationPaused && <p role="status" className="text-sm text-muted-foreground">Automatic dispatch is paused during iPhone testing. No new dispatch can be approved here.</p>}
    {loading ? <p role="status" className="text-sm text-muted-foreground">Loading repair…</p> : job ? <>
      <p className="text-sm font-semibold">{statusLabels[job.state.status] || job.state.status}</p>
      <p className="text-sm text-muted-foreground">{job.state.trade} · {job.state.assignment?.vendor.name || 'No available vendor'}</p>
      {job.state.appointment && <p className="text-sm">{labelWindow(job.state.appointment, job.state.timezone)} ({job.state.timezone}){job.state.appointment.unattended ? ' · Unattended entry authorized' : ''}</p>}
      {job.state.completion && <div className="space-y-2"><p className="whitespace-pre-wrap text-sm">{job.state.completion.summary || 'Vendor submitted an after photo.'}</p><button type="button" className="min-h-11 text-sm font-semibold text-primary" onClick={viewPhoto}>View after photo</button>{photoUrl && <img src={photoUrl} alt="Vendor’s after photo" className="max-h-72 w-full rounded-lg object-contain" />}</div>}
      {outbox.length > 0 && <p role="alert" className="text-sm text-destructive">{outbox.length} notification(s) need delivery review. Contact the tenant or vendor directly and check the backend message log.</p>}
      {needsOwnerReview && <p className="text-sm text-destructive">Automation is paused for owner review. Contact the tenant and vendor to resolve this repair.</p>}
      <RepairTimeline job={job} createdAt={request.createdAt} />
    </> : request.urgency === 'high' ? <p className="text-sm text-destructive">Urgent report: contact the tenant and coordinate directly. Automatic dispatch is disabled.</p> : <>
      <p className="text-sm text-muted-foreground">Approve once to contact ranked vendors and coordinate routine scheduling.</p>
      <label className="block text-sm">Trade<select value={trade} onChange={e => setTrade(e.target.value)} className={`${repairInput} mt-1`}>{trades.map(t => <option key={t}>{t}</option>)}</select></label>
      {!request.autoBookingConsent && <p className="text-sm text-muted-foreground">This request needs tenant availability and automatic-booking consent before dispatch. Contact the tenant; existing requests are not opted in automatically.</p>}
      <Button onClick={approve} disabled={!canApprove}>{busy ? 'Approving…' : 'Approve dispatch'}</Button>
    </>}
    {message && <p role="status" className="text-sm">{message}</p>}
    {!job && <RepairSettings propertyId={request.propertyId} />}
  </section>;
}
