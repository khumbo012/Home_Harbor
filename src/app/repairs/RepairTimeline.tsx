import React from 'react';
import { statusLabels } from './api';
import { repairResponsibility, timelineEvents } from './repairPresentation.mjs';
import type { OwnerRepairJob } from './models';

const actionLabels: Record<string, string> = { submitted: 'Tenant submitted repair', approve: 'Owner approved dispatch', book: 'Vendor confirmed appointment', book_unattended: 'Authorized unattended visit booked', prefer_change: 'Tenant requested another time', cannot_access: 'Tenant updated visit access', availability: 'Tenant supplied availability', propose: 'Vendor proposed alternative times', accept_proposal: 'Tenant accepted an alternative', ack_cancel: 'Vendor acknowledged cancellation', complete: 'Vendor submitted completion photo', looks_good: 'Tenant confirmed repair', still_not_fixed: 'Tenant requested a callback', free_callback: 'Vendor accepted free callback', fee_applies: 'Vendor disputed callback', tick: 'Scheduled follow-up processed', decline: 'Vendor declined repair', release: 'Vendor released repair', soft_hold: 'Vendor requested a short hold', authorize_unattended: 'Tenant authorized unattended scheduling', clarify: 'Vendor reply needed clarification' };
export function RepairTimeline({ job, createdAt }: { job: OwnerRepairJob; createdAt: string }) {
  const { responsible, nextAction } = repairResponsibility(job.state.status);
  const events = timelineEvents(job.state.history || [], createdAt);
  const format = (at: string) => new Intl.DateTimeFormat(undefined, { timeZone: job.state.timezone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(at));
  return <section className="space-y-4 border-t border-border pt-4" aria-label="Repair timeline">
    <h3 className="text-sm font-semibold">Repair timeline</h3>
    <dl className="space-y-2 text-sm"><div><dt className="text-xs text-muted-foreground">Responsible now</dt><dd className="font-semibold">{responsible}</dd></div><div><dt className="text-xs text-muted-foreground">Next action</dt><dd>{nextAction}</dd></div>{job.next_tick && <div><dt className="text-xs text-muted-foreground">Recorded follow-up deadline</dt><dd>{format(job.next_tick)}</dd></div>}</dl>
    <p className="text-xs text-muted-foreground">Times shown in {job.state.timezone}.</p>
    <ol className="space-y-0 border-l border-border pl-4">{events.map((event, i) => <li className="relative pb-5 last:pb-0" key={`${event.at}-${i}`}><span aria-hidden="true" className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-primary" /><p className="text-sm font-semibold">{actionLabels[event.action] || 'Repair updated'}</p><p className="mt-1 text-xs text-muted-foreground">{statusLabels[event.status] || event.status}</p><time className="mt-1 block text-xs text-muted-foreground" dateTime={event.at}>{format(event.at)}</time></li>)}</ol>
  </section>;
}
