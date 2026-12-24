alter table public.tenant_requests add column if not exists availability_windows jsonb not null default '[]';
alter table public.tenant_requests add column if not exists auto_booking_consent boolean not null default false;

create table public.repair_settings (
  owner_id uuid not null references auth.users(id) on delete cascade,
  property_id text not null,
  trade text not null,
  timezone text not null,
  access_details text not null default '',
  owner_phone text not null check (owner_phone ~ '^\+[1-9][0-9]{7,14}$'),
  vendors jsonb not null check (jsonb_typeof(vendors) = 'array'),
  primary key (owner_id, property_id, trade)
);
alter table public.repair_settings enable row level security;
create policy owner_settings on public.repair_settings for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create table public.repair_jobs (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.tenant_requests(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  state jsonb not null,
  version integer not null default 0,
  next_tick timestamptz,
  created_at timestamptz not null default now()
);
alter table public.repair_jobs enable row level security;
create policy owner_jobs_read on public.repair_jobs for select to authenticated using (owner_id = auth.uid());
create index repair_jobs_due on public.repair_jobs(next_tick) where next_tick is not null;

create table public.repair_events (
  job_id uuid not null references public.repair_jobs(id) on delete cascade,
  event_id text not null,
  created_at timestamptz not null default now(),
  primary key(job_id, event_id)
);
alter table public.repair_events enable row level security;

create table public.repair_sms_choices (
  phone text primary key,
  choices jsonb not null,
  expires_at timestamptz not null
);
alter table public.repair_sms_choices enable row level security;

create or replace function public.guard_coordinated_request()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if auth.role() <> 'service_role' and exists(select 1 from repair_jobs where request_id=old.id) then
    raise exception 'Use the repair coordination workflow for this request';
  end if;
  return new;
end; $$;
create trigger guard_coordinated_request before update on public.tenant_requests for each row execute function public.guard_coordinated_request();

-- Timezone, owner contact, and entry details belong to the property, not its trade.
create table public.repair_properties (
  owner_id uuid not null references auth.users(id) on delete cascade,
  property_id text not null,
  timezone text not null,
  access_details text not null default '',
  owner_phone text not null check(owner_phone ~ '^\+[1-9][0-9]{7,14}$'),
  primary key(owner_id,property_id)
);
alter table public.repair_properties enable row level security;
create policy owner_repair_properties on public.repair_properties for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());

create table public.repair_outbox (
  id uuid primary key,
  job_id uuid not null references public.repair_jobs(id) on delete cascade,
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','sending','sent','failed','unknown')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  provider_id text,
  last_error text,
  created_at timestamptz not null default now()
);
alter table public.repair_outbox enable row level security;
create policy owner_outbox_read on public.repair_outbox for select to authenticated using (exists(select 1 from public.repair_jobs j where j.id=job_id and j.owner_id=auth.uid()));
create index repair_outbox_pending on public.repair_outbox(available_at) where status='pending';

-- Only the service-role Edge Function can commit transitions or claim messages.
create or replace function public.commit_repair(p_job uuid, p_version integer, p_event text, p_state jsonb, p_next timestamptz, p_effects jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare j public.repair_jobs; e jsonb;
begin
  select * into j from repair_jobs where id=p_job for update;
  if not found then raise exception 'Repair not found'; end if;
  if exists(select 1 from repair_events where job_id=p_job and event_id=p_event) then return 'duplicate'; end if;
  if j.version <> p_version then return 'conflict'; end if;
  insert into repair_events(job_id,event_id) values(p_job,p_event);
  update repair_jobs set state=p_state,version=version+1,next_tick=p_next where id=p_job;
  for e in select * from jsonb_array_elements(p_effects) loop
    insert into repair_outbox(id,job_id,payload) values((e->>'id')::uuid,p_job,e);
  end loop;
  update tenant_requests set status=case when p_state->>'status' like 'closed_%' then 'resolved' else 'in-progress' end where id=j.request_id;
  return 'ok';
end; $$;
revoke all on function public.commit_repair(uuid,integer,text,jsonb,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.commit_repair(uuid,integer,text,jsonb,timestamptz,jsonb) to service_role;

create or replace function public.claim_repair_messages()
returns setof public.repair_outbox language plpgsql security definer set search_path=public as $$
begin
  -- An interrupted provider call has unknown delivery. Do not blindly send it twice.
  update repair_outbox set status='unknown',last_error='Worker interrupted; verify Twilio delivery before retrying' where status='sending' and locked_at < now()-interval '5 minutes';
  return query update repair_outbox set status='sending',attempts=attempts+1,locked_at=now()
    where id in (select id from repair_outbox where status='pending' and available_at<=now() order by created_at for update skip locked limit 30) returning *;
end; $$;
revoke all on function public.claim_repair_messages() from public,anon,authenticated;
grant execute on function public.claim_repair_messages() to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('repair-photos','repair-photos',false,10485760,array['image/jpeg','image/png','image/webp','image/heic']) on conflict(id) do nothing;
-- Uploads use short-lived signed URLs issued only to the active vendor capability.
create policy owner_repair_photos on storage.objects for select to authenticated using(bucket_id='repair-photos' and (storage.foldername(name))[1]=auth.uid()::text);
