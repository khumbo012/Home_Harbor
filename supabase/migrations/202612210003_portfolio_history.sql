-- Preserve history during the JSON portfolio transition. All checks run in
-- the same transaction as the existing updated_at compare-and-set write.
begin;
create function public.hh_guard_portfolio_history() returns trigger
language plpgsql security invoker set search_path='' as $$
declare
  tasks jsonb := coalesce(new.data->'tasks','[]'::jsonb);
  tenants jsonb := coalesce(new.data->'tenants','[]'::jsonb) || coalesce(new.data->'formerTenants','[]'::jsonb);
begin
  if exists (select from jsonb_array_elements(tasks) t group by t->>'id' having count(*)>1)
    or exists (select from jsonb_array_elements(tenants) t group by t->>'id' having count(*)>1)
    or exists (select from jsonb_array_elements(tasks) t where t->>'series' is not null
      group by t->>'series',t->>'ordinal' having count(*)>1)
    or exists (select from jsonb_array_elements(tasks) t where t->>'series' is not null and t->>'status'='pending'
      group by t->>'series' having count(*)>1)
    or exists (select from jsonb_array_elements(tenants) t cross join lateral jsonb_array_elements(t->'history') h
      group by t->>'id',h->>'id' having count(*)>1)
  then raise exception 'Duplicate record or occurrence' using errcode='23505'; end if;

  if tg_op='UPDATE' then
    if exists (
      select from jsonb_array_elements(old.data->'formerTenants') archived
      where not exists (select from jsonb_array_elements(new.data->'formerTenants') kept where kept=archived)
    ) then raise exception 'Former tenancy records must be retained' using errcode='23514'; end if;
    if exists (
      select from jsonb_array_elements(old.data->'tasks') prior
      where prior->>'completedOn' is not null and not exists (
        select from jsonb_array_elements(tasks) current_task where current_task=prior
      )
    ) then raise exception 'Completed occurrence history is immutable' using errcode='23514'; end if;
    if exists (
      select from jsonb_array_elements(old.data->'tenants') prior
      cross join lateral jsonb_array_elements(prior->'history') with ordinality as e(entry,pos)
      where not exists (
        select from jsonb_array_elements(tenants) current_tenant
        where current_tenant->>'id'=prior->>'id' and (current_tenant->'history'->(e.pos::int-1))=e.entry
      )
    ) then raise exception 'Lease history must be retained in order' using errcode='23514'; end if;
  end if;
  return new;
end $$;
revoke all on function public.hh_guard_portfolio_history() from public,anon,authenticated;
create trigger hh_guard_portfolio_history before insert or update of data on public.user_portfolios
for each row execute function public.hh_guard_portfolio_history();
-- Auth account removal still cascades through the existing deletion workflow.
create policy hh_keep_portfolio_history on public.user_portfolios as restrictive for delete to authenticated
using (not jsonb_path_exists(data,'$.formerTenants[*]')
  and not jsonb_path_exists(data,'$.tasks[*].completedOn')
  and not jsonb_path_exists(data,'$.tenants[*].history[*]'));
commit;
