-- Metadata and operational switch only; no customer records or writes.
with deletion as (
  select to_regprocedure('public.account_file_batch(uuid)') as batch,
         to_regprocedure('public.cleanup_deleted_owner()') as cleanup
)
select
  (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p')) as public_tables,
  (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity) as public_tables_without_rls,
  (select count(*) from storage.buckets where id in ('documents','tenant-request-files','repair-photos') and not public) as expected_private_buckets,
  batch is not null as deletion_batch_present,
  cleanup is not null as deletion_cleanup_present,
  coalesce(has_function_privilege('service_role',batch,'EXECUTE'),false) as service_batch_execute,
  coalesce(has_function_privilege('anon',batch,'EXECUTE'),false) or coalesce(has_function_privilege('authenticated',batch,'EXECUTE'),false) or
    coalesce(has_function_privilege('anon',cleanup,'EXECUTE'),false) or coalesce(has_function_privilege('authenticated',cleanup,'EXECUTE'),false) as unexpected_deletion_execute,
  exists(select 1 from pg_trigger where tgrelid='auth.users'::regclass and tgname='home_harbor_cleanup' and tgenabled in ('O','A') and not tgisinternal and tgfoid=cleanup) as deletion_trigger_enabled,
  coalesce((select paused from public.repair_integration_control where id=true),false) as repair_paused
from deletion;
