-- Run after repair-runtime-setup.sql and configuring project_url in Supabase Vault.
-- The worker validates repair_worker_secret through a service-role-only database function.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.unschedule(jobid) from cron.job where jobname='home-harbor-repair-worker';
select cron.schedule('home-harbor-repair-worker','* * * * *',$$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='project_url') || '/functions/v1/repair-worker',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='repair_worker_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 50000
  );
$$);
