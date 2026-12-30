import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { seal, open, checksum, objectKey, manifestFor, verifyRecoveryObjects } from './synthetic-recovery.mjs';
import {PGlite} from '@electric-sql/pglite';
const sql = name => readFile(new URL('../supabase/'+name+'.sql',import.meta.url),'utf8');
test('synthetic encrypted database and separate binary snapshot restore isolation and deletion controls', async () => {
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
    const sourceObjects = new Map();
    for (const owner of [a,b]) for (const bucket of ['documents','tenant-request-files','repair-photos']) {
      const name=owner+'/synthetic-fixture.bin';
      const row={bucket_id:bucket,name};
      await db.query('insert into storage.objects(bucket_id,name) values ($1,$2)',[bucket,name]);
      sourceObjects.set(objectKey(row),Buffer.from('synthetic bytes:'+bucket+':'+owner));
    }
    const metadata=(await db.query('select bucket_id,name from storage.objects')).rows;
    const manifest=manifestFor(metadata,sourceObjects);
    verifyRecoveryObjects(metadata,sourceObjects,manifest);
    const image=await db.dumpDataDir('gzip');
    const imageBytes=Buffer.from(await image.arrayBuffer());
    assert.ok(imageBytes.length>0);
    const key=randomBytes(32); // ephemeral test key, not stored or logged
    const dbBackup=seal(imageBytes,key);
    const dbChecksum=checksum(imageBytes);
    const objectBackup=seal(Buffer.from(JSON.stringify({manifest,objects:[...sourceObjects].map(([id,bytes])=>[id,bytes.toString('base64')])})),key);
    const restoredBytes=open(dbBackup,key);
    assert.equal(checksum(restoredBytes),dbChecksum);
    restored=new PGlite({loadDataDir:new Blob([restoredBytes])});
    const restoredPackage=JSON.parse(open(objectBackup,key).toString('utf8'));
    const restoredObjects=new Map(restoredPackage.objects.map(([id,bytes])=>[id,Buffer.from(bytes,'base64')]));
    const restoredMetadata=(await restored.query('select bucket_id,name from storage.objects')).rows;
    verifyRecoveryObjects(restoredMetadata,restoredObjects,restoredPackage.manifest);
    assert.equal(restoredObjects.size,6);
    const missing=new Map(restoredObjects); missing.delete(restoredPackage.manifest[0].id);
    assert.throws(()=>verifyRecoveryObjects(restoredMetadata,missing,restoredPackage.manifest),/Object count/);
    const corrupted=new Map(restoredObjects); corrupted.set(restoredPackage.manifest[0].id,Buffer.from('bad'));
    assert.throws(()=>verifyRecoveryObjects(restoredMetadata,corrupted,restoredPackage.manifest),/checksum/);
    const tampered={...objectBackup,ciphertext:Buffer.from(objectBackup.ciphertext)};
    tampered.ciphertext[0]^=1;
    assert.throws(()=>open(tampered,key));
    key.fill(0);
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
    const ownerVisible=(await restored.query('select bucket_id,name from storage.objects')).rows;
    assert.equal(ownerVisible.length,3);
    assert.ok(ownerVisible.every(row=>row.name.startsWith(a+'/')));
    for(const row of ownerVisible) assert.ok(restoredObjects.has(objectKey(row)));
    await restored.exec("reset role; set role authenticated; set app.subject='"+b+"'");
    assert.deepEqual((await restored.query('select user_id from user_portfolios')).rows,[{user_id:b}]);
    assert.ok((await restored.query('select name from storage.objects')).rows.every(row=>row.name.startsWith(b+'/')));
    await restored.exec('reset role');
    // The real cleanup trigger prevents deletion until actual file-removal control completes.
    await assert.rejects(restored.query('delete from auth.users where id=$1',[a]),/Remove account files/);
    const files=(await restored.query('select * from public.account_file_batch($1)',[a])).rows;
    assert.equal(files.length,3);
    for(const row of files) {
      restoredObjects.delete(objectKey(row)); // synthetic object store simulates separate binary deletion
      await restored.query('delete from storage.objects where bucket_id=$1 and name=$2',[row.bucket_id,row.name]);
    }
    await restored.query('delete from auth.users where id=$1',[a]);
    assert.equal(Number((await restored.query('select count(*) from user_portfolios where user_id=$1',[a])).rows[0].count),0);
    assert.equal(Number((await restored.query('select count(*) from user_portfolios where user_id=$1',[b])).rows[0].count),1);
    const remainingMetadata=(await restored.query('select bucket_id,name from storage.objects')).rows;
    assert.equal(remainingMetadata.length,3);
    assert.ok(remainingMetadata.every(row=>row.name.startsWith(b+'/')));
    verifyRecoveryObjects(remainingMetadata,restoredObjects,manifest.filter(row=>row.id.split('/')[1]===b));
    console.log('Synthetic encrypted recovery: 2 owners, 6 binary objects, missing/corrupt/tampered object rejection, owner isolation and one-account cleanup passed.');

  } finally {
    if(restored) await restored.close();
    await db.close();
  }
});
