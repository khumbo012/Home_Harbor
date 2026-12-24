-- After schema.sql, repair coordination and tenant-intake.sql. No automatic cutover.
begin;

-- One account per owner. Use auth.users.id directly, never profile metadata.
create table public.hh_accounts (
  account_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.hh_properties (
  account_id uuid not null references public.hh_accounts on delete cascade,
  id uuid not null default gen_random_uuid(),
  legacy_id text,
  name text not null check (btrim(name) <> ''),
  address text not null check (btrim(address) <> ''),
  city text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (account_id,id),
  unique (account_id,legacy_id)
);
create table public.hh_units (
  account_id uuid not null,
  property_id uuid not null,
  id uuid not null default gen_random_uuid(),
  label text not null check (btrim(label) <> ''),
  archived_at timestamptz,
  primary key (account_id,property_id,id),
  foreign key (account_id,property_id) references public.hh_properties on delete cascade
);
create unique index hh_active_unit_label on public.hh_units
  (account_id,property_id,lower(btrim(label))) where archived_at is null;

create table public.hh_history (
  account_id uuid not null,
  property_id uuid not null,
  unit_id uuid,
  event_key text not null check (btrim(event_key) <> ''),
  kind text not null check (btrim(kind) <> ''),
  occurred_at timestamptz not null default now(),
  primary key(account_id,property_id,event_key),
  foreign key(account_id,property_id) references public.hh_properties on delete cascade,
  foreign key(account_id,property_id,unit_id) references public.hh_units on delete cascade
);
create index hh_history_time on public.hh_history(account_id,property_id,occurred_at desc);

-- Only trusted code may reserve or finalize an object. No new storage policies
-- grant access to existing paths. Keep the current uploader until cutover.
create table public.hh_files (
  account_id uuid not null,
  property_id uuid not null,
  id uuid not null default gen_random_uuid(),
  reservation_key uuid not null,
  object_path text generated always as (account_id::text || '/' || id::text) stored unique,
  byte_count bigint not null check (byte_count > 0),
  state text not null default 'reserved' check (state in ('reserved','ready','deleting','removed')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes',
  check (expires_at > created_at),
  primary key(account_id,id),
  unique(account_id,reservation_key),
  foreign key(account_id,property_id) references public.hh_properties on delete cascade
);
create index hh_expiring_files on public.hh_files(expires_at) where state='reserved';
create index hh_property_files on public.hh_files(account_id,property_id);

do $$
declare rel text;
begin
  foreach rel in array array['hh_accounts','hh_properties','hh_units','hh_history','hh_files'] loop
    execute format('alter table public.%I enable row level security',rel);
    execute format('revoke all on public.%I from public,anon,authenticated,service_role',rel);
    execute format('grant select on public.%I to authenticated',rel);
    execute format('create policy owner_read on public.%I for select to authenticated using (account_id=(select auth.uid()))',rel);
    execute format('grant select,insert on public.%I to service_role',rel);
    if rel in ('hh_properties','hh_units','hh_files') then
      execute format('grant update on public.%I to service_role',rel);
    end if;
  end loop;
end $$;

-- Restrict legacy access to operations used by the current client. RLS
-- still checks each row. Table-wide privileges such as TRUNCATE bypass RLS.
revoke all on public.user_portfolios, public.feedback, public.analytics_events,
  public.tenant_requests, public.repair_jobs, public.repair_properties,
  public.repair_settings, public.repair_events, public.repair_sms_choices,
  public.repair_outbox from public,anon,authenticated;
grant select,insert,update,delete on public.user_portfolios, public.repair_properties,
  public.repair_settings to authenticated;
grant select,insert on public.feedback, public.analytics_events to authenticated;
grant select on public.tenant_requests, public.repair_jobs to authenticated;
grant update(status) on public.tenant_requests to authenticated;
grant select(id,job_id,status,last_error) on public.repair_outbox to authenticated;

-- Enforce the same owner for the coordinated job without adding a second
-- PostgREST relationship between jobs and requests.
alter table public.tenant_requests add constraint hh_request_owner unique (owner_id,id);
alter table public.repair_jobs drop constraint repair_jobs_request_id_fkey;
alter table public.repair_jobs add constraint repair_jobs_request_id_fkey
 foreign key(owner_id,request_id) references public.tenant_requests(owner_id,id) on delete cascade;

-- Fail closed if a private bucket is missing or has drifted to public.
do $$
begin
 if (select count(*) from storage.buckets where id in ('documents','tenant-request-files','repair-photos') and public is false) <> 3 then
   raise exception 'Verify private storage configuration before continuing';
 end if;
end $$;
commit;
