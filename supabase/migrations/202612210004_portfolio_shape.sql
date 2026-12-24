-- Enforce collection types on new writes without scanning historical rows.
begin;
set local lock_timeout = '3s';
alter table public.user_portfolios add constraint hh_portfolio_shape check (
  data is not null and jsonb_typeof(data) = 'object'
  and jsonb_typeof(coalesce(data->'properties','[]'))='array'
  and jsonb_typeof(coalesce(data->'tenants','[]'))='array'
  and jsonb_typeof(coalesce(data->'formerTenants','[]'))='array'
  and jsonb_typeof(coalesce(data->'maintenance','[]'))='array'
  and jsonb_typeof(coalesce(data->'tasks','[]'))='array'
  and jsonb_typeof(coalesce(data->'docs','[]'))='array'
  and jsonb_typeof(coalesce(data->'activity','[]'))='array'
  and jsonb_typeof(coalesce(data->'assets','[]'))='array'
  and jsonb_typeof(coalesce(data->'services','[]'))='array'
  and jsonb_typeof(coalesce(data->'contractors','[]'))='array'
  and jsonb_typeof(coalesce(data->'readAlerts','[]'))='array'
) not valid;
commit;
