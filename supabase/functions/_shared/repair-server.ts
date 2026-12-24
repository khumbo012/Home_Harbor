import { createClient } from 'npm:@supabase/supabase-js@2';
import { transition } from './repair-engine.mjs';

export const env = (name: string) => { const value = Deno.env.get(name); if (!value) throw new Error(`${name} is not configured`); return value; };
export const db = () => createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
export const publicUrl = () => { const url = new URL(env('PUBLIC_APP_URL')); if (url.protocol !== 'https:' && url.hostname !== 'localhost') throw new Error('PUBLIC_APP_URL must use HTTPS'); return url.origin; };
export const endpoint = (name: string) => `${env('SUPABASE_URL')}/functions/v1/${name}`;
export const check = (result: any) => { if (result.error) throw new Error(result.error.message); return result.data; };

export async function repairAutomationPaused() {
  const control = check(await db().from('repair_integration_control').select('paused').eq('id', true).maybeSingle());
  return control?.paused !== false;
}

export async function commit(jobId: string, action: any, eventId: string) {
  const client = db();
  for (let attempt = 0; attempt < 4; attempt++) {
    const job = check(await client.from('repair_jobs').select('*').eq('id', jobId).single());
    if (action.assignmentId && action.assignmentId !== job.state.assignment?.id) throw new Error('Vendor offer has been revoked.');
    if (check(await client.from('repair_events').select('event_id').eq('job_id', jobId).eq('event_id', eventId)).length) return job;
    if (action.expectedVersion !== undefined && action.expectedVersion !== job.version) throw new Error('This repair changed. Refresh and try again.');
    const result = transition(job.state, action);
    const outcome = check(await client.rpc('commit_repair', { p_job: jobId, p_version: job.version, p_event: eventId, p_state: result.state, p_next: result.nextTick, p_effects: result.effects }));
    if (outcome !== 'conflict') return { ...job, state: result.state, version: job.version + 1 };
  }
  throw new Error('Repair changed concurrently. Please try again.');
}

export async function capability(token: string) {
  if (!/^[0-9a-f-]{36}$/.test(token)) throw new Error('Invalid or expired link.');
  const client = db();
  let jobs = check(await client.from('repair_jobs').select('*').or(`state->>tenantToken.eq.${token},state->assignment->>token.eq.${token}`).limit(1));
  if (!jobs.length) jobs = check(await client.from('repair_jobs').select('*').contains('state', { cancellations: [{ token }] }).limit(1));
  const job = jobs[0]; if (!job) throw new Error('Invalid or expired link.');
  if (job.state.tenantToken === token) return { job, role: 'tenant' };
  if (job.state.assignment?.token === token && !job.state.assignment.released && !(job.state.status === 'dispatching' && Date.now() >= Date.parse(job.state.assignment.deadline))) return { job, role: 'vendor' };
  const cancellation = job.state.cancellations.find((c: any) => c.token === token);
  if (cancellation) return { job, role: 'cancellation', cancellation };
  throw new Error('Vendor offer has expired.');
}

export async function view(job: any, role: string, cancellation?: any) {
  const s = job.state;
  if (cancellation) cancellation = s.cancellations.find((c: any) => c.id === cancellation.id);
  let photoUrl = null;
  if (s.completion?.photoPath && role !== 'cancellation') photoUrl = check(await db().storage.from('repair-photos').createSignedUrl(s.completion.photoPath, 300)).signedUrl;
  return { id: job.id, version: job.version, role, status: cancellation ? 'visit_cancelled' : s.status, title: s.title, description: s.description,
    property: s.property, unit: s.unit, timezone: s.timezone, windows: s.windows, appointment: cancellation ? null : s.appointment,
    proposal: s.proposal, hasAccessDetails: Boolean(s.accessDetails), unattendedAuthorized: s.unattendedAuthorized,
    accessDetails: role === 'vendor' && s.appointment?.unattended ? s.accessDetails : undefined,
    tenantContact: role === 'vendor' ? { name: s.tenantName, phone: s.tenantPhone } : undefined,
    vendorName: s.assignment?.vendor.name, photoUrl, summary: s.completion?.summary, closedAt: s.closedAt,
    cancellation: cancellation ? { id: cancellation.id, acknowledgedAt: cancellation.acknowledgedAt, appointment: cancellation.appointment } : null };
}
export const tenantActions = ['prefer_change', 'cannot_access', 'availability', 'authorize_unattended', 'accept_proposal', 'looks_good', 'still_not_fixed'];
export const vendorActions = ['book', 'book_unattended', 'soft_hold', 'decline', 'release', 'propose', 'complete', 'free_callback', 'fee_applies', 'clarify'];

export async function validatePhoto(job: any, path: string) {
  const prefix = `${job.owner_id}/${job.id}/${job.state.assignment.id}/`;
  if (typeof path !== 'string' || !path.startsWith(prefix) || path.slice(prefix.length).includes('/')) throw new Error('Upload an after photo for this repair first.');
  const files = check(await db().storage.from('repair-photos').list(prefix.slice(0, -1), { search: path.slice(prefix.length) }));
  if (!files.some((f: any) => f.name === path.slice(prefix.length) && Number(f.metadata?.size) > 0 && String(f.metadata?.mimetype).startsWith('image/'))) throw new Error('After photo upload is missing.');
}

export async function sendTwilio(phone: string, body: string, voiceUrl?: string) {
  if (await repairAutomationPaused()) throw new Error('Repair messaging is paused while iPhone testing is in progress.');
  const data = new URLSearchParams({ To: phone, From: env('TWILIO_FROM_NUMBER') });
  if (voiceUrl) data.set('Url', voiceUrl); else data.set('Body', body);
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env('TWILIO_ACCOUNT_SID')}/${voiceUrl ? 'Calls' : 'Messages'}.json`, {
    method: 'POST', headers: { Authorization: `Basic ${btoa(`${env('TWILIO_ACCOUNT_SID')}:${env('TWILIO_AUTH_TOKEN')}`)}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: data,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(`Twilio ${response.status}: ${result.message || 'request failed'}`);
  return result.sid;
}

export function windowLabel(w: any, timezone: string) {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: timezone, dateStyle: 'medium', timeStyle: 'short' });
  return `${fmt.format(new Date(w.start))} – ${fmt.format(new Date(w.end))} (${timezone})`;
}
