-- Apply after schema, repair coordination and tenant intake.
-- Read Storage metadata only. Actual objects are removed through the Storage API.
create or replace function public.account_file_batch(p_owner uuid)
returns table(bucket_id text, name text)
language sql stable security definer set search_path = '' as $$
  select o.bucket_id, o.name from storage.objects o
  where o.bucket_id in ('documents','tenant-request-files','repair-photos')
    and o.name like p_owner::text || '/%'
  order by o.bucket_id, o.name limit 100;
$$;
revoke all on function public.account_file_batch(uuid) from public, anon, authenticated;
grant execute on function public.account_file_batch(uuid) to service_role;

-- Run before cascades remove the job tokens. Keep other owners' choices in their original slots.
create or replace function public.cleanup_deleted_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
declare affected text[];
begin
  if exists(select 1 from public.account_file_batch(old.id)) then
    raise exception 'Remove account files before deleting the owner';
  end if;
  delete from public.intake_limits where scope = 'owner:' || old.id::text
    or scope like 'property:' || old.id::text || ':%'
    or scope like 'files:' || old.id::text || ':%';

  with tokens as (
    select state->>'tenantToken' token from public.repair_jobs where owner_id=old.id
    union select state #>> '{assignment,token}' from public.repair_jobs where owner_id=old.id
    union select payload->>'token' from public.repair_outbox o
      join public.repair_jobs j on o.job_id=j.id where j.owner_id=old.id
  ), cleaned as (
    select c.phone, jsonb_agg(case when t.token is null then v.item else 'null'::jsonb end order by v.n) as remaining
    from public.repair_sms_choices c
    cross join lateral jsonb_array_elements(c.choices) with ordinality v(item,n)
    left join tokens t on t.token=v.item->>'token'
    group by c.phone having count(t.token)>0
  ), changed as (
    update public.repair_sms_choices c set choices=cleaned.remaining
    from cleaned where c.phone=cleaned.phone returning c.phone
  )
  select array_agg(phone) into affected from changed;
  delete from public.repair_sms_choices c where c.phone=any(affected) and not exists
    (select 1 from jsonb_array_elements(c.choices) item where item->>'token' is not null);
  return old;
end;
$$;
revoke all on function public.cleanup_deleted_owner() from public, anon, authenticated;
drop trigger if exists home_harbor_cleanup on auth.users;
create trigger home_harbor_cleanup before delete on auth.users
for each row execute function public.cleanup_deleted_owner();
