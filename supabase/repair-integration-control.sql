create table if not exists public.repair_integration_control (
  id boolean primary key default true check (id),
  paused boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.repair_integration_control enable row level security;
revoke all on public.repair_integration_control from anon, authenticated;
grant all on public.repair_integration_control to service_role;
insert into public.repair_integration_control(id, paused) values (true, true)
on conflict(id) do update set paused=true,updated_at=now();
