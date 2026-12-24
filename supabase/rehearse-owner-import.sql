-- Rehearsal ONLY. Execute on a disposable copy as database administrator.
-- Never infer tenants from a unit count. Block ambiguous records for review.
begin;
create temporary table hh_source on commit drop as
with source as (
 select user_id account_id, x.p,
   count(*) over(partition by user_id,x.p->>'id') as copies
 from public.user_portfolios
 cross join lateral jsonb_array_elements(case
   when not (data ? 'properties') and jsonb_typeof(data)='object' then '[]'::jsonb
   when jsonb_typeof(data->'properties')='array' then data->'properties'
   else '[null]'::jsonb end) x(p)
)
select account_id,p,
 case when copies<>1 then 'duplicate ID'
      when jsonb_typeof(p->'id') is distinct from 'string' or nullif(btrim(p->>'id'),'') is null then 'invalid ID'
      when jsonb_typeof(p->'name') is distinct from 'string' or nullif(btrim(p->>'name'),'') is null then 'invalid name'
      when jsonb_typeof(p->'address') is distinct from 'string' or nullif(btrim(p->>'address'),'') is null then 'invalid address'
      when jsonb_typeof(p->'units') is distinct from 'number' or (p->>'units') !~ '^([1-9]|1[0-9]|20)$' then 'review unit count'
 end reason
from source;

insert into public.hh_accounts(account_id) select user_id from public.user_portfolios;
insert into public.hh_properties(account_id,legacy_id,name,address,city)
 select account_id,p->>'id',p->>'name',p->>'address',p->>'city' from hh_source where reason is null;
insert into public.hh_units(account_id,property_id,label)
 select h.account_id,h.id,'Unit '||n
 from public.hh_properties h join hh_source s
 on h.account_id=s.account_id and h.legacy_id=s.p->>'id'
 cross join lateral generate_series(1,case when s.reason is null then (s.p->>'units')::integer else 0 end) n;
select reason,count(*) as held from hh_source where reason is not null group by reason;
select (select count(*) from hh_source) as source_count,
 (select count(*) from public.hh_properties) as imported,
 (select count(*) from hh_source where reason is not null) as held,
 (select coalesce(sum((p->>'units')::integer),0) from hh_source where reason is null) as expected_units,
 (select count(*) from public.hh_units) as actual_units;
rollback;
