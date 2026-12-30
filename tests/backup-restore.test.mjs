import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const sql = name => readFile(new URL('../supabase/'+name+'.sql',import.meta.url),'utf8');
test('synthetic database snapshot restores owner isolation, private buckets and deletion controls', async () => {
  const db = new PGlite();
  let restored;
  const a='00000000-0000-4000-8000-000000000001';
  const b='00000000-0000-4000-8000-000000000002';
  try {
  await db.exec(`
    create role authenticated; create role anon; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('app.subject',true),'')::uuid$$;
    create function auth.role() returns text language sql as $$select current_user::text$$;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(),name text,bucket_id text);
    alter table storage.objects enable row level security;
    create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
    grant usage on schema auth,storage to anon,authenticated,service_role;
    grant select,insert,update,delete on storage.objects to authenticated,anon;
    alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
  `);
  for(const name of ['schema','migrations/202612010001_repair_coordination','tenant-intake','repair-integration-control','account-deletion'])
    await db.exec(await sql(name));
    await db.exec(await sql('migrations/202612210001_owner_foundation'));
    for (const id of [a,b]) {
      await db.query('insert into auth.users values ($1)',[id]);
      await db.query('insert into user_portfolios(user_id,data) values ($1,$2)',[id,'{}']);
    }
    const image = await db.dumpDataDir('gzip');
    assert.ok(image.size>0);
    restored = new PGlite({loadDataDir:image});
    const health=(await restored.query(await sql('release-health-readonly'))).rows[0];
    assert.equal(Number(health.public_tables_without_rls),0);
    assert.equal(Number(health.expected_private_buckets),3);
    assert.equal(health.deletion_trigger_enabled,true);
    assert.equal(health.service_batch_execute,true);
    assert.equal(health.unexpected_deletion_execute,false);
    assert.equal(health.repair_paused,true);
    assert.equal(Number((await restored.query('select count(*) from user_portfolios')).rows[0].count),2);
    await restored.exec("set role authenticated; set app.subject='"+a+"'");
    assert.deepEqual((await restored.query('select user_id from user_portfolios')).rows,[{user_id:a}]);
  } finally {
    if(restored) await restored.close();
    await db.close();
  }
});
