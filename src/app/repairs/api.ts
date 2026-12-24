import { supabase } from '../services';

export async function repairApi<T = unknown>(action: string, options: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) throw new Error('Cloud connection is not configured.');
  const { data, error } = await supabase.functions.invoke('repair-api', { body: { action, eventId: crypto.randomUUID(), ...options } });
  if (error) {
    let detail = error.message;
    try { detail = (await error.context?.json())?.error || detail; } catch { /* Keep the connection error when no JSON response is available. */ }
    throw new Error(detail);
  }
  if (data?.error) throw new Error(data.error);
  return data as T;
}

export const statusLabels: Record<string, string> = {
  visit_cancelled: 'Visit cancelled — acknowledgment required',
  needs_dispatch: 'Needs Owner Action', dispatching: 'Contacting preferred vendor', scheduled: 'Appointment confirmed',
  rebooking: 'Finding a replacement time', awaiting_tenant_availability: 'Awaiting Tenant Availability',
  owner_review: 'Scheduling — Owner Review', pending_tenant_confirmation: 'Pending Tenant Confirmation',
  closed_confirmed: 'Closed — Tenant Confirmed', closed_no_response: 'Closed — No Tenant Response',
  callback_review: 'Callback — Vendor Review', callback_disputed: 'Callback Disputed — Owner Review',
};
export function labelWindow(w: { start: string; end: string }, timezone: string) {
  const format = new Intl.DateTimeFormat(undefined, { timeZone: timezone, dateStyle: 'medium', timeStyle: 'short' });
  return `${format.format(new Date(w.start))} – ${format.format(new Date(w.end))}`;
}
