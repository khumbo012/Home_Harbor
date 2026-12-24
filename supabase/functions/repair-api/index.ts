import { capability, check, commit, db, publicUrl, repairAutomationPaused, tenantActions, vendorActions, validatePhoto, view } from '../_shared/repair-server.ts';
import { createRepair } from '../_shared/repair-engine.mjs';
import { readLimitedJson } from '../_shared/request-body.mjs';

Deno.serve(async (request) => {
  const origin = request.headers.get('origin') || '';
  const allowed = [publicUrl(), 'capacitor://localhost', 'http://localhost'];
  if (Deno.env.get('ALLOW_LOCAL_DEVELOPMENT') === 'true') allowed.push(origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:') ? origin : '');
  const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : publicUrl(), 'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info', 'Access-Control-Allow-Methods': 'POST,OPTIONS', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
  if (request.method === 'OPTIONS') return new Response(null, { headers });
  try {
    if (request.method !== 'POST') throw new Error('Use POST.');
    const body = await readLimitedJson(request); const client = db();
    if (body.action !== 'view' && await repairAutomationPaused()) throw new Error('Automatic repair coordination is paused while iPhone testing is in progress.');
    let job, role, cancellation;
    if (body.token) ({ job, role, cancellation } = await capability(body.token));
    else {
      const jwt = request.headers.get('authorization')?.replace(/^Bearer /, '');
      if (!jwt) throw new Error('Sign in to continue.');
      const user = check(await client.auth.getUser(jwt)).user;
      if (!user) throw new Error('Sign in to continue.');
      role = 'owner';
      if (body.action === 'approve') {
        const repairRequest = check(await client.from('tenant_requests').select('*').eq('id', body.requestId).eq('owner_id', user.id).single());
        if (repairRequest.status === 'resolved') throw new Error('Reopen the request before dispatching.');
        const settings = check(await client.from('repair_settings').select('*').eq('owner_id', user.id).eq('property_id', repairRequest.property_id).eq('trade', body.trade).single());
        const property = check(await client.from('repair_properties').select('*').eq('owner_id', user.id).eq('property_id', repairRequest.property_id).single());
        const state = createRepair(repairRequest, { ...settings, ...property }, Date.now());
        const inserted = await client.from('repair_jobs').insert({ owner_id: user.id, request_id: repairRequest.id, state }).select('*').single();
        if (inserted.error?.code === '23505') job = check(await client.from('repair_jobs').select('*').eq('request_id', repairRequest.id).eq('owner_id', user.id).single());
        else job = check(inserted);
        if (job.state.status === 'needs_dispatch') job = await commit(job.id, { type: 'approve' }, `approve:${job.id}`);
        return Response.json(await view(job, role), { headers });
      }
      job = check(await client.from('repair_jobs').select('*').eq('id', body.jobId).eq('owner_id', user.id).single());
    }
    if (body.action === 'view') return Response.json(await view(job, role, cancellation), { headers });
    if (body.action === 'upload_photo') {
      if (role !== 'vendor' || job.state.status !== 'scheduled') throw new Error('Only the scheduled vendor can upload completion photos.');
      const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' };
      if (!extensions[body.mimeType]) throw new Error('Choose a JPEG, PNG, WebP or HEIC photo.');
      const path = `${job.owner_id}/${job.id}/${job.state.assignment.id}/${crypto.randomUUID()}.${extensions[body.mimeType]}`;
      const upload = check(await client.storage.from('repair-photos').createSignedUploadUrl(path));
      return Response.json({ path, token: upload.token }, { headers });
    }
    const action = { ...(body.payload || {}), type: body.action, expectedVersion: body.version };
    if (role === 'vendor') {
      if (!vendorActions.includes(action.type)) throw new Error('Action not permitted.');
      action.assignmentId = job.state.assignment.id;
      if (action.type === 'complete') await validatePhoto(job, action.photoPath);
    } else if (role === 'tenant') { if (!tenantActions.includes(action.type)) throw new Error('Action not permitted.'); }
    else if (role === 'cancellation') {
      if (action.type !== 'ack_cancel') throw new Error('Only cancellation acknowledgment is permitted.');
      action.cancellationId = cancellation.id;
    } else throw new Error('Owners approve dispatch; scheduling changes require the tenant or vendor link.');
    const eventId = body.eventId;
    if (!/^[0-9a-f-]{36}$/.test(eventId || '')) throw new Error('An idempotency key is required.');
    const updated = await commit(job.id, action, eventId);
    return Response.json(await view(updated, role, cancellation), { headers });
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Repair action failed.' }, { status: 400, headers }); }
});
