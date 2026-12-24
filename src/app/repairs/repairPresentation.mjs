const handled = new Set(['dispatching', 'scheduled', 'rebooking', 'awaiting_tenant_availability', 'pending_tenant_confirmation', 'callback_review']);
export function repairGroup(request) {
  if (request.status === 'resolved' || request.repairStatus?.startsWith('closed_')) return 'finished';
  if (request.urgency === 'high') return 'decision';
  if (handled.has(request.repairStatus)) return 'handled';
  if (!request.repairStatus && request.status === 'in-progress') return 'handled';
  return 'decision';
}
export function repairResponsibility(status) {
  const descriptions = {
    dispatching: ['Vendor', 'Choose an offered time or decline the repair.'],
    scheduled: ['Vendor', 'Attend the confirmed visit and submit completion evidence.'],
    rebooking: ['Vendor and tenant', 'Confirm a replacement time. An existing visit stays active unless cancelled.'],
    awaiting_tenant_availability: ['Tenant', 'Provide replacement availability.'],
    pending_tenant_confirmation: ['Tenant', 'Confirm the repair or report that it is still not fixed.'],
    callback_review: ['Original vendor', 'Confirm a free callback or flag a fee dispute.'],
    closed_confirmed: ['No action needed', 'Tenant confirmed the repair.'],
    closed_no_response: ['No action needed', 'Closed without tenant confirmation; the callback window may still be open.'],
    callback_disputed: ['Owner', 'Resolve the callback fee dispute with the tenant and vendor.'],
    owner_review: ['Owner', 'Resolve the scheduling exception with the tenant and vendor.'],
  };
  const [responsible, nextAction] = descriptions[status] || ['Owner', 'Review the request and decide the next step.'];
  return { responsible, nextAction };
}
export function timelineEvents(history, createdAt) {
  return [{ at: createdAt, action: 'submitted', status: 'needs_dispatch' }, ...history]
    .filter(event => Number.isFinite(Date.parse(event.at)))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
