import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const db = new PGlite();
try {
  // Supabase supplies these schemas, roles and storage helpers in production.
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$select null::uuid$$;
    create function auth.role() returns text language sql as $$select 'service_role'::text$$;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid,name text,bucket_id text);
    create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
    create table public.tenant_requests(id uuid primary key,owner_id uuid references auth.users(id),status text);`);
  await db.exec(await readFile(new URL('../supabase/migrations/202612010001_repair_coordination.sql', import.meta.url), 'utf8'));
  const owner = '11111111-1111-4111-8111-111111111111', request = '22222222-2222-4222-8222-222222222222';
  const job = '33333333-3333-4333-8333-333333333333', message = '44444444-4444-4444-8444-444444444444';
  await db.query('insert into auth.users values($1)', [owner]);
  await db.query('insert into tenant_requests(id,owner_id,status) values($1,$2,$3)', [request, owner, 'open']);
  await db.query('insert into repair_jobs(id,request_id,owner_id,state) values($1,$2,$3,$4)', [job, request, owner, JSON.stringify({ status: 'needs_dispatch' })]);
  const commit = async (version, event, status, effects = []) => (await db.query('select commit_repair($1,$2,$3,$4,$5,$6) result', [job, version, event, JSON.stringify({ status }), null, JSON.stringify(effects)])).rows[0].result;
  assert.equal(await commit(0, 'approve', 'dispatching', [{ id: message, role: 'vendor' }]), 'ok');
  assert.equal(await commit(0, 'approve', 'dispatching', [{ id: message }]), 'duplicate');
  assert.equal(await commit(0, 'stale-booking', 'scheduled'), 'conflict');
  assert.equal((await db.query('select version from repair_jobs')).rows[0].version, 1);
  assert.equal((await db.query('select count(*)::int n from repair_outbox')).rows[0].n, 1);
  const claimed = await db.query('select * from claim_repair_messages()');
  assert.equal(claimed.rows.length, 1);
  assert.equal((await db.query('select * from claim_repair_messages()')).rows.length, 0);
  // A duplicate outbox ID aborts the whole transition, including its state and event.
  await assert.rejects(() => commit(1, 'must-rollback', 'scheduled', [{ id: message }]));
  assert.equal((await db.query('select version from repair_jobs')).rows[0].version, 1);
  assert.equal((await db.query("select count(*)::int n from repair_events where event_id='must-rollback'")).rows[0].n, 0);
  assert.equal(await commit(1, 'close', 'closed_no_response'), 'ok');
  assert.equal((await db.query('select status from tenant_requests')).rows[0].status, 'resolved');
  await db.exec("update repair_outbox set locked_at=now()-interval '6 minutes'; select * from claim_repair_messages();");
  assert.equal((await db.query('select status from repair_outbox')).rows[0].status, 'unknown');
  await db.exec('set role authenticated');
  await assert.rejects(() => db.query('select commit_repair($1,2,$2,$3,null,$4)', [job, 'attack', '{}', '[]']));
  console.log('Migration, duplicate events, stale versions, transactional rollback, exclusive message claims, interrupted deliveries and restricted RPC permissions passed.');
} finally { await db.close(); }
