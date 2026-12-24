-- Deployment follow-up for an existing repair schema. No provider credentials are stored here.
revoke all on function public.guard_coordinated_request() from public, anon, authenticated;
alter function public.set_updated_at() set search_path = public;

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists(select 1 from vault.secrets where name='repair_worker_secret') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'repair_worker_secret');
  end if;
end;
$$;

create or replace function public.repair_worker_authorized(p_secret text)
returns boolean language sql security definer set search_path = '' as $$
  select exists(select 1 from vault.decrypted_secrets where name='repair_worker_secret' and decrypted_secret=p_secret);
$$;
revoke all on function public.repair_worker_authorized(text) from public, anon, authenticated;
grant execute on function public.repair_worker_authorized(text) to service_role;
