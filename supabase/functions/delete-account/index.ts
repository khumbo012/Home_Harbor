import { db, publicUrl } from '../_shared/repair-server.ts';
import { eraseAccount, recentPassword } from '../_shared/account-deletion.mjs';

Deno.serve(async request => {
  const origin = request.headers.get('origin');
  if (origin && ![publicUrl(), 'capacitor://localhost'].includes(origin) &&
      !(Deno.env.get('ALLOW_LOCAL_DEVELOPMENT') === 'true' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)))
    return new Response(null, {status:403});
  const headers = {
    'Access-Control-Allow-Origin': origin || publicUrl(), 'Vary':'Origin', 'Cache-Control':'no-store',
    'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info,x-confirm-deletion',
    'Access-Control-Allow-Methods':'POST,OPTIONS',
  };
  if (request.method === 'OPTIONS') return new Response(null, {headers});
  const reply = (status:number) => Response.json({deleted:status === 200}, {status, headers});
  if (request.method !== 'POST') return reply(405);
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return reply(401);
  try {
    const client = db();
    const {data:{user}, error} = await client.auth.getUser(token);
    if (error || !user || !recentPassword(token, user.id)) return reply(401);
    if (request.headers.get('x-confirm-deletion') !== user.id) return reply(403);
    await eraseAccount(client, user.id);
    return reply(200);
  } catch {
    return reply(503);
  }
});
