import { check, db, env, publicUrl } from '../_shared/repair-server.ts';
import { IntakeError, readIntakeBody, sha256, validateIntake, validateIntakeFile } from '../_shared/tenant-intake.mjs';

Deno.serve(async request => {
  const origin = request.headers.get('origin');
  const headers = {
    'Access-Control-Allow-Origin': origin || publicUrl(),
    'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info,x-intake-token,x-retry-key',
    'Access-Control-Allow-Methods': 'POST,OPTIONS',
    'Cache-Control': 'no-store', 'Vary': 'Origin',
  };
  const reply = (body: object, status = 200) => Response.json(body, { headers, status });
  if (origin && ![publicUrl(), 'capacitor://localhost'].includes(origin) &&
      !(Deno.env.get('ALLOW_LOCAL_DEVELOPMENT') === 'true' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)))
    return new Response(null, {status:403});
  if (request.method === 'OPTIONS') return new Response(null, {headers});
  if (request.method !== 'POST') return reply({error:'Use POST.'},405);
  const client = db();
  const invalid = new IntakeError('This link is no longer valid. Ask the owner for a new link.', 404);
  async function limit(scope: string, max: number, seconds: number) {
    if (check(await client.rpc('intake_allow',{p_scope:scope,p_max:max,p_seconds:seconds})) !== true)
      throw new IntakeError('Too many requests. Try again later or contact the owner directly.',429);
  }
  try {
    const token = request.headers.get('x-intake-token');
    const type = request.headers.get('content-type') || '';
    if (!token) {
      const jwt = /^Bearer (.+)$/i.exec(request.headers.get('authorization') || '')?.[1];
      if (!jwt) throw new IntakeError('Sign in to manage links.',401);
      const {data:{user},error} = await client.auth.getUser(jwt);
      if (error || !user) throw new IntakeError('Sign in to manage links.',401);
      const {propertyId,action,tenantId=''} = JSON.parse(new TextDecoder().decode(await readIntakeBody(request,2048)));
      if (typeof tenantId !== 'string' || tenantId.length>200) throw invalid;
      if (!(tenantId ? ['unit-copy','unit-replace','unit-revoke'] : ['copy','revoke']).includes(action) || typeof propertyId !== 'string' || !propertyId || propertyId.length > 200) throw invalid;
      const key = {owner_id:user.id,property_id:propertyId,tenant_id:tenantId};
      if (action === 'revoke' || action === 'unit-revoke') {
        check(await client.from('intake_links').delete().match(key));
        return reply({revoked:true});
      }
      if (tenantId) {
        const grant = check(await client.rpc('hh_unit_link',{
          p_owner:user.id,p_property:propertyId,p_tenant:tenantId,p_replace:action==='unit-replace'
        }));
        if (!grant) throw invalid;
        return reply({url:publicUrl() + '/request/#' + grant});
      }
      const portfolio = check(await client.from('user_portfolios').select('data').eq('user_id',user.id).single());
      if (!portfolio.data?.properties?.some((p:{id:string})=>p.id === propertyId))
        throw new IntakeError('Wait for this property to sync before copying its link.');
      check(await client.from('intake_links').upsert(key,{onConflict:'owner_id,property_id,tenant_id',ignoreDuplicates:true}));
      const link = check(await client.from('intake_links').select('token').match(key).single());
      return reply({url:publicUrl() + '/request/#' + link.token});
    }
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(token)) throw invalid;
    // Source throttling is supplementary. The owner/property caps never trust client headers.
    const source = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'unknown';
    await limit('source:' + await sha256(env('SUPABASE_SERVICE_ROLE_KEY') + ':' + source), 25, 600);
    if (type.startsWith('application/json')) {
      const body = JSON.parse(new TextDecoder().decode(await readIntakeBody(request,256)));
      if (body?.action !== 'track') throw invalid;
      const report = check(await client.rpc('hh_track',{p_tracking:token}));
      if (!report) throw invalid;
      return reply(report);
    }
    const link = check(await client.from('intake_links').select('owner_id,property_id,unit_label').eq('token',token).maybeSingle());
    if (!link) throw invalid;
    const scope = link.owner_id + ':' + link.property_id;
    await limit('property:' + scope, 12, 3600);
    await limit('owner:' + link.owner_id, 60, 3600);
    if (!/^multipart\/form-data;/i.test(type)) throw new IntakeError('Invalid form.');
    const form = await new Response(await readIntakeBody(request),{headers:{'Content-Type':type}}).formData();
    const raw = form.get('details'), file = form.get('file');
    if (typeof raw !== 'string' || raw.length > 32000 || form.getAll('details').length !== 1 ||
      form.getAll('file').length > 1 || (file !== null && !(file instanceof File)) ||
      [...form.keys()].some(k => !['file','details'].includes(k))) throw new IntakeError('Invalid form.');
    const retryKey = request.headers.get('x-retry-key') ?? crypto.randomUUID();
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(retryKey))
      throw new IntakeError('Invalid request reference.');
    const details = JSON.parse(raw);
    if (link.unit_label && details?.unit?.trim() !== link.unit_label.trim())
      throw new IntakeError('The unit does not match this link. Check with the owner.');
    const d = validateIntake(details);
    let digest = '';
    const id = crypto.randomUUID();
    let attachment = {};
    let path = '';
    const bucket = client.storage.from('tenant-request-files');
    if (file instanceof File) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      digest = await sha256(bytes);
      const info = validateIntakeFile(bytes,file.type,file.name);
      await limit('files:' + scope, 15, 86400);
      path = link.owner_id + '/' + id + '/attachment.' + info.extension;
      check(await bucket.upload(path,bytes,{contentType:file.type,upsert:false}));
      attachment = {file_path:path, file_name:'attachment.' + info.extension, mime_type:file.type};
    }
    const fingerprint = await sha256(JSON.stringify([d,digest]));
    const result = await client.rpc('hh_submit_once',{p_token:token,p_key:retryKey,p_fingerprint:fingerprint,p_row:{
      id, title:d.title, description:d.description, unit:d.unit, tenant_name:d.tenantName,
      tenant_phone:d.tenantPhone, tenant_email:d.tenantEmail || null, urgency:d.urgency,
      permission_to_enter:d.permissionToEnter, preferred_times:d.preferredTimes,
      availability_windows:d.availabilityWindows, auto_booking_consent:d.autoBookingConsent, ...attachment,
    }});
    // Never remove evidence after a timeout with an unknown commit outcome.
    if (result.error && result.error.code !== 'HH409') throw result.error;
    if (path && result.data !== id) await bucket.remove([path]);
    if (result.error) throw new IntakeError('A different request was already received. Contact the owner before submitting again.',409);
    if (!result.data) throw invalid;
    const receipt = check(await client.from('hh_intake_receipts').select('tracking_id')
      .eq('grant_id',token).eq('retry_key',retryKey).single());
    return reply({submitted:true,reference:result.data,tracking:receipt.tracking_id},result.data===id ? 201 : 200);
  } catch (error) {
    if (error instanceof IntakeError) return reply({error:error.message},error.status);
    if (error instanceof SyntaxError) return reply({error:'Check the request details.'},400);
    return reply({error:'Unable to send this request. Try again or contact the owner directly.'},503);
  }
});
