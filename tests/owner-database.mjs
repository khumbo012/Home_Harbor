import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const db = new PGlite();
const sql = name => readFile(new URL('../supabase/'+name+'.sql',import.meta.url),'utf8');
const [a,b,property,unit,request] = [1,2,3,4,5].map(n=>'00000000-0000-4000-8000-00000000000'+n);
const query = async (s,args=[]) => (await db.query(s,args)).rows;
const deny = async (s,code='42501') => assert.rejects(query(s),e=>e.code===code);
const login = id => db.exec("reset role; set role authenticated; set app.subject='"+id+"'");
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
  const migration=await sql('migrations/202612210001_owner_foundation');
  await db.exec("update storage.buckets set public=true where id='documents'");
  await assert.rejects(db.exec(migration), /private storage/);
  await db.exec("rollback; update storage.buckets set public=false where id='documents'");
  await db.exec(migration);
  for(const owner of [a,b]){
    await query('insert into auth.users values($1)',[owner]);
    const valid={id:'same',name:'Home',address:'Address',units:2};
    await query('insert into user_portfolios(user_id,data) values ($1,$2)',[owner,JSON.stringify({properties:[valid,{...valid,id:'hold',units:0}]})]);
  }
  const rehearsal=await sql('rehearse-owner-import');
  for(let i=0;i<2;i++){
    const result=(await db.exec(rehearsal)).at(-2).rows[0];
    assert.deepEqual(Object.values(result).map(Number),[4,2,2,4,4]);
    assert.deepEqual(await query('select * from hh_accounts'),[]);
  }
  await db.exec(`
    insert into hh_accounts(account_id) select id from auth.users;
    insert into hh_properties(account_id,id,name,address) values ('${a}','${property}','A','Private');
    insert into hh_units(account_id,property_id,id,label) values ('${a}','${property}','${unit}','One');
    insert into hh_history(account_id,property_id,unit_id,event_key,kind) values ('${a}','${property}','${unit}','one','service');
    insert into hh_files(account_id,property_id,reservation_key,byte_count) values ('${a}','${property}','${unit}',20);
    insert into tenant_requests(id,owner_id,property_id,tenant_name,title,description) values ('${request}','${a}','same','Test','Leak','Test');
    insert into storage.objects(bucket_id,name) select id,'${a}/private' from storage.buckets;
  `);
  await deny(`insert into hh_units(account_id,property_id,label) values ('${b}','${property}','Two')`,'23503');
  await deny(`insert into hh_units(account_id,property_id,label) values ('${a}','${property}',' ONE ')`,'23505');
  await deny(`insert into repair_jobs(owner_id,request_id,state) values ('${b}','${request}','{}')`,'23503');
  await deny(`insert into hh_files(account_id,property_id,reservation_key,byte_count) values ('${a}','${property}','${unit}',20)`,'23505');
  await db.exec(`
    insert into feedback(user_id,type,message) values ('${a}','idea','test');
    insert into analytics_events(user_id,event_name) values ('${a}','test');
    insert into repair_properties(owner_id,property_id,timezone,owner_phone)
      values ('${a}','same','UTC','+15555555555');
    insert into repair_settings(owner_id,property_id,trade,timezone,owner_phone,vendors)
      values ('${a}','same','test','UTC','+15555555555','[]');
    insert into intake_links(owner_id,property_id) values ('${a}','same');
  `);
  const tables=['hh_properties','hh_units','hh_files','hh_history','tenant_requests','feedback','analytics_events','repair_properties','repair_settings'];
  for(const owner of [a,b]){
    await login(owner);
    assert.deepEqual(await query('select account_id from hh_accounts'),[{account_id:owner}]);
    assert.deepEqual(await query('select user_id from user_portfolios'),[{user_id:owner}]);
    for(const table of tables) assert.equal((await query('select * from '+table)).length,owner===a?1:0);
    assert.equal((await query('select * from storage.objects')).length,owner===a?3:0);
    await deny('delete from hh_units');
    await deny('truncate user_portfolios');
    await deny("update hh_properties set name='edited'");
    await deny("select * from repair_events");
    await deny("select * from repair_sms_choices");
    await deny("select * from intake_limits");
    await deny("select payload from repair_outbox");
    await deny("select intake_allow('test',1,1)");
    await deny("select * from account_file_batch('"+a+"')");
    await deny("update user_portfolios set user_id='"+(owner===a?b:a)+"'");
    assert.equal((await query("update storage.objects set name=name where bucket_id='documents' returning name")).length,owner===a?1:0);
    await deny("update tenant_requests set description='edited'");
    assert.equal((await query("update tenant_requests set status='resolved' returning id")).length,owner===a?1:0);
    await deny("select * from intake_links");
    await deny("select * from repair_integration_control");
  }
  await deny(`insert into storage.objects(bucket_id,name) values ('documents','${a}/new')`);
  await db.exec(`reset role;
    insert into repair_jobs(id,owner_id,request_id,state) values ('${unit}','${a}','${request}','{}');
    insert into repair_outbox(id,job_id,payload) values ('${property}','${unit}','{}');`);
  for(const owner of [a,b]){
    await login(owner);
    assert.equal((await query('select id from repair_jobs')).length,owner===a?1:0);
    assert.equal((await query('select id,status,last_error from repair_outbox')).length,owner===a?1:0);
  }
  await db.exec('reset role; set role anon');
  for(const table of ['hh_accounts','user_portfolios','repair_jobs','repair_outbox',...tables]) await deny('select * from '+table);
  assert.deepEqual(await query('select * from storage.objects'),[]);
  await db.exec('reset role');
  await db.exec(await sql('migrations/202612210002_scoped_intake'));
  await login(b);
  await deny("select * from hh_intake_receipts");
  await deny("select hh_unit_link('"+a+"','same','first',false)");
  await db.exec('reset role');
  const tenant = {id:'first',propertyId:'same',unit:'2A'};
  const assign = tenants => query("update user_portfolios set data=jsonb_set(data,'{tenants}',$1::jsonb) where user_id=$2",[JSON.stringify(tenants),a]);
  await assign([tenant]);
  const grant = async (owner,replace=false) => (await query("select hh_unit_link($1,'same','first',$2) token",[owner,replace]))[0].token;
  await db.exec("set role service_role");
  assert.equal(await grant(b),null);
  const token=await grant(a);
  assert.equal(await grant(a),token);
  const submit = async (key,id,digest='same') => (await query("select hh_submit_once($1,$2,$3,$4) receipt",
    [key,unit,digest,JSON.stringify({id,unit:'wrong',tenant_name:'Test',title:'Test',description:'Test',urgency:'low',permission_to_enter:false,preferred_times:'',availability_windows:[],auto_booking_consent:false})]))[0].receipt;
  assert.equal(await submit(token,property),property);
  assert.equal(await submit(token,unit),property);
  await assert.rejects(submit(token,unit,'changed'),e=>e.code==='HH409');
  assert.deepEqual(await query('select unit from tenant_requests where id=$1',[property]),[{unit:'2A'}]);
  const [{tracking_id}] = await query('select tracking_id from hh_intake_receipts where request_id=$1',[property]);
  const track = async key => (await query('select hh_track($1) status',[key]))[0].status;
  assert.equal(await track(property),null);
  assert.equal(await track(token),null);
  const status = await track(tracking_id);
  assert.deepEqual(Object.keys(status).sort(),['reference','status','submittedAt']);
  assert.equal(status.reference,property);
  const replacement=await grant(a,true);
  assert.equal(await track(tracking_id),null);
  assert.notEqual(token,replacement);
  assert.equal(await submit(token,unit),null);
  await db.exec("reset role");
  await assign([{...tenant,unit:'2B'}]);
  await assign([tenant]);
  assert.equal(await submit(replacement,unit),null);
  const moved=await grant(a);
  await assign([]);
  assert.equal(await submit(moved,unit),null);
  assert.deepEqual(await query('select * from hh_intake_receipts'),[]);
  console.log('Scoped intake, owner checks, retry receipts, rotation and turnover passed.');
  await db.exec(await sql('migrations/202612210003_portfolio_history'));
  await login(a);
  await db.exec("reset role");
  await db.exec(await sql('migrations/202612210004_portfolio_shape'));
  await login(a);
  await deny("update user_portfolios set data=data || '{\"assets\":null}'::jsonb", '23514');
  const historyTenant={...tenant,history:[{id:'decision-1',choice:'Renewal agreed'}]};
  const done={id:'task',series:'task',ordinal:0,completedOn:'2026-12-20',status:'done'};
  const next={id:'task:1',series:'task',ordinal:1,status:'pending'};
  const saveRecords=(tasks,tenants=[historyTenant])=>query(
    "update user_portfolios set data=data || $1::jsonb where user_id=$2 returning user_id",
    [JSON.stringify({tasks,tenants}),a]);
  assert.equal((await saveRecords([done,next])).length,1);
  await assert.rejects(saveRecords([done,next,{...next,id:'other',ordinal:2}]),e=>e.code==='23505');
  await assert.rejects(saveRecords([done,next,{...next,id:'other',status:'done'}]),e=>e.code==='23505');
  await assert.rejects(saveRecords([next]),e=>e.code==='23514');
  await assert.rejects(saveRecords([done,next],[]),e=>e.code==='23514');
  await assert.rejects(saveRecords([done,next],[{...tenant,history:[{id:'changed'}]}]),e=>e.code==='23514');
  assert.equal((await saveRecords([done,next],[{...tenant,history:[...historyTenant.history,{id:'decision-2'}]}])).length,1);
  await db.exec('reset role');
  const departing=await grant(a);
  await login(a);
  await query("update user_portfolios set data=data || jsonb_build_object('formerTenants',data->'tenants','tenants','[]'::jsonb) where user_id=$1",[a]);
  await assert.rejects(query("update user_portfolios set data=data-'formerTenants' where user_id=$1",[a]),e=>e.code==='23514');
  assert.deepEqual(await query('delete from user_portfolios returning user_id'),[]);
  await db.exec('reset role');
  assert.equal(await submit(departing,unit),null);
  await db.exec('reset role');
  console.log('Series uniqueness, completed records and append-only lease history passed.');
  await assert.rejects(query("delete from auth.users where id='"+a+"'"),/Remove account files/);
  await db.exec("reset role; delete from storage.objects; delete from auth.users where id='"+a+"'");
  for(const table of tables) assert.deepEqual(await query('select * from '+table),[]);
  assert.deepEqual(await query('select account_id from hh_accounts'),[{account_id:b}]);
  console.log('Owner isolation, storage, constraints, dry-run rollback and deletion passed.');
} finally { await db.close(); }
