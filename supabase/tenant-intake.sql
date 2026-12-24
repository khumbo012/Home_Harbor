-- Apply after schema.sql and repair coordination, together with the updated web client.
begin;
create table if not exists public.intake_links (
  owner_id uuid not null references auth.users(id) on delete cascade,
  property_id text not null,
  token uuid not null unique default gen_random_uuid(),
  primary key(owner_id, property_id)
);
create table if not exists public.intake_limits (
  scope text primary key,
  hits integer not null,
  expires_at timestamptz not null
);
create index if not exists intake_expiry on public.intake_limits(expires_at);
alter table public.intake_links enable row level security;
alter table public.intake_limits enable row level security;
revoke all on public.intake_links, public.intake_limits from public, anon, authenticated;
grant select, insert, update, delete on public.intake_links, public.intake_limits to service_role;

-- Atomic counters shared across function instances. Only the service can choose a scope.
create or replace function public.intake_allow(p_scope text, p_max integer, p_seconds integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.intake_limits where scope in
    (select scope from public.intake_limits where expires_at <= now() order by scope limit 32);
  insert into public.intake_limits as l values (p_scope, 1, now() + make_interval(secs => p_seconds))
  on conflict(scope) do update set
    hits = case when l.expires_at <= now() then 1 else l.hits + 1 end,
    expires_at = case when l.expires_at <= now() then excluded.expires_at else l.expires_at end
  where l.expires_at <= now() or l.hits < p_max;
  return found;
end $$;

-- Recheck ownership and link validity under lock after the optional file upload.
create or replace function public.intake_submit(p_token uuid, p_row jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  link public.intake_links;
  prop text;
  r public.tenant_requests;
begin
  select * into link from public.intake_links where token = p_token for share;
  if not found then return false; end if;
  select item->>'name' into prop from public.user_portfolios u
    cross join lateral jsonb_array_elements(u.data->'properties') item
    where u.user_id = link.owner_id and item->>'id' = link.property_id limit 1;
  if prop is null then return false; end if;
  r := jsonb_populate_record(null::public.tenant_requests,p_row);
  insert into public.tenant_requests(id,owner_id,property_id,property_name,unit,tenant_name,tenant_email,
    tenant_phone,title,description,urgency,permission_to_enter,preferred_times,availability_windows,
    auto_booking_consent,file_name,file_path,mime_type,status)
  values(r.id,link.owner_id,link.property_id,prop,r.unit,r.tenant_name,r.tenant_email,r.tenant_phone,
    r.title,r.description,r.urgency,r.permission_to_enter,r.preferred_times,r.availability_windows,
    r.auto_booking_consent,r.file_name,r.file_path,r.mime_type,'open');
  return true;
end $$;
revoke all on function public.intake_allow(text,integer,integer), public.intake_submit(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.intake_allow(text,integer,integer), public.intake_submit(uuid,jsonb) to service_role;
grant insert on public.tenant_requests to service_role;
drop policy if exists "Anyone can submit tenant requests" on public.tenant_requests;
revoke insert on public.tenant_requests from public,anon,authenticated;
drop policy if exists "Anyone can upload tenant request files" on storage.objects;
update storage.buckets set public=false,file_size_limit=5242880,
  allowed_mime_types=array['image/jpeg','image/png','image/webp','image/heic','application/pdf']
  where id='tenant-request-files';
commit;
