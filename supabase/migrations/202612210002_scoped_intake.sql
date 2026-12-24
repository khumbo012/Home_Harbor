-- Requires tenant-intake.sql. Deploy together with the updated tenant-intake handler.
begin;
alter table public.intake_links
  add column tenant_id text not null default '',
  add column unit_label text not null default '',
  add constraint valid_unit_scope check (
    (tenant_id='' and unit_label='') or (tenant_id<>'' and length(btrim(unit_label)) between 1 and 100)
  ),
  drop constraint intake_links_pkey,
  add primary key (owner_id,property_id,tenant_id);

-- Retire grants on deletion, transfer, move-out or unit changes. No recreation
-- when an owner later reuses the old unit label.
create function public.hh_retire_links() returns trigger language plpgsql
security definer set search_path='' as $$
begin
  if tg_op='DELETE' then
    delete from public.intake_links where owner_id=old.user_id;
  else
    delete from public.intake_links l where owner_id=old.user_id and (
      not exists (select from jsonb_array_elements(new.data->'properties') p where p->>'id'=l.property_id)
      or (tenant_id<>'' and not exists (
        select from jsonb_array_elements(new.data->'tenants') t
        where t->>'id'=l.tenant_id and t->>'propertyId'=l.property_id and t->>'unit'=l.unit_label
      )));
  end if;
  return null;
end $$;
revoke all on function public.hh_retire_links() from public,anon,authenticated;
create trigger hh_retire_links after update of data or delete on public.user_portfolios
 for each row execute function public.hh_retire_links();

create function public.hh_unit_link(p_owner uuid,p_property text,p_tenant text,p_replace boolean)
returns uuid language plpgsql set search_path='' as $$
declare portfolio jsonb; label text; result uuid;
begin
  select data into portfolio from public.user_portfolios where user_id=p_owner for update;
  if not exists (select from jsonb_array_elements(portfolio->'properties') p where p->>'id'=p_property) then return null; end if;
  select t->>'unit' into label from jsonb_array_elements(portfolio->'tenants') t
    where t->>'id'=p_tenant and t->>'propertyId'=p_property;
  if nullif(btrim(label),'') is null or p_tenant='' then return null; end if;
  if p_replace then
    delete from public.intake_links where owner_id=p_owner and property_id=p_property and tenant_id=p_tenant;
  end if;
  insert into public.intake_links as l(owner_id,property_id,tenant_id,unit_label)
    values(p_owner,p_property,p_tenant,label)
    on conflict (owner_id,property_id,tenant_id) do update
    set token=case when p_replace or l.unit_label<>excluded.unit_label then gen_random_uuid() else l.token end,
        unit_label=excluded.unit_label
    returning token into result;
  return result;
end $$;

create table public.hh_intake_receipts (
  tracking_id uuid not null unique default gen_random_uuid(),
  grant_id uuid not null references public.intake_links(token) on delete cascade on update cascade,
  retry_key uuid not null,
  fingerprint text not null,
  request_id uuid not null references public.tenant_requests(id) on delete cascade,
  primary key(grant_id,retry_key)
);
alter table public.hh_intake_receipts enable row level security;
revoke all on public.hh_intake_receipts from public,anon,authenticated;
grant select,insert on public.hh_intake_receipts to service_role;

create function public.hh_submit_once(p_token uuid,p_key uuid,p_fingerprint text,p_row jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare link public.intake_links; receipt public.hh_intake_receipts; result uuid;
begin
  select * into link from public.intake_links where token=p_token for update;
  if not found then return null; end if;
  if link.tenant_id<>'' then
    if not exists (
      select from public.user_portfolios u cross join lateral jsonb_array_elements(u.data->'tenants') t
      where u.user_id=link.owner_id and t->>'id'=link.tenant_id and t->>'propertyId'=link.property_id
        and t->>'unit'=link.unit_label
    ) then return null; end if;
    p_row := jsonb_set(p_row,'{unit}',to_jsonb(link.unit_label));
  end if;
  select * into receipt from public.hh_intake_receipts where grant_id=p_token and retry_key=p_key;
  if found then
    if receipt.fingerprint is distinct from p_fingerprint then raise exception 'Changed retry' using errcode='HH409'; end if;
    return receipt.request_id;
  end if;
  if not public.intake_submit(p_token,p_row) then return null; end if;
  result := (p_row->>'id')::uuid;
  insert into public.hh_intake_receipts(grant_id,retry_key,fingerprint,request_id) values(p_token,p_key,p_fingerprint,result);
  return result;
end $$;
revoke execute on function public.intake_submit(uuid,jsonb) from service_role;
revoke all on function public.hh_submit_once(uuid,uuid,text,jsonb), public.hh_unit_link(uuid,text,text,boolean)
 from public,anon,authenticated;
grant execute on function public.hh_submit_once(uuid,uuid,text,jsonb), public.hh_unit_link(uuid,text,text,boolean) to service_role;
-- A reference number or a submission token alone cannot read a report.
create function public.hh_track(p_tracking uuid) returns jsonb
 language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('reference',r.id,'status',r.status,'submittedAt',r.created_at)
  from public.hh_intake_receipts c
  join public.intake_links l on l.token=c.grant_id
  join public.tenant_requests r on r.id=c.request_id and r.owner_id=l.owner_id and r.property_id=l.property_id
  where c.tracking_id=p_tracking
$$;
revoke all on function public.hh_track(uuid) from public,anon,authenticated;
grant execute on function public.hh_track(uuid) to service_role;
commit;
