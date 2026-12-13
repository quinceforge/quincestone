-- Expected failures are part of the race; keep going through every deal.
\set ON_ERROR_STOP off
set role authenticated;
select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub',
  case when :worker % 2 = 1 then 'b1000000-0000-4000-8000-000000000004'
       when :worker % 4 = 0 then 'b1000000-0000-4000-8000-000000000001'
       else 'b1000000-0000-4000-8000-000000000002' end)::text, false);
select set_config('race.version', case when :worker % 2 = 1 then '1' else '2' end, false);
\set n 1
begin;
select public.accept_deal_offer((select o.id from public.deal_offers o join public.deals d on d.id = o.deal_id
  where d.title = 'qde-race-competing-versions-' || :n and o.version = current_setting('race.version')::int),
  current_setting('race.version')::int);
select pg_sleep(0.1);
commit;
\set n 2
begin;
select public.accept_deal_offer((select o.id from public.deal_offers o join public.deals d on d.id = o.deal_id
  where d.title = 'qde-race-competing-versions-' || :n and o.version = current_setting('race.version')::int),
  current_setting('race.version')::int);
select pg_sleep(0.1);
commit;
\set n 3
begin;
select public.accept_deal_offer((select o.id from public.deal_offers o join public.deals d on d.id = o.deal_id
  where d.title = 'qde-race-competing-versions-' || :n and o.version = current_setting('race.version')::int),
  current_setting('race.version')::int);
select pg_sleep(0.1);
commit;
\set n 4
begin;
select public.accept_deal_offer((select o.id from public.deal_offers o join public.deals d on d.id = o.deal_id
  where d.title = 'qde-race-competing-versions-' || :n and o.version = current_setting('race.version')::int),
  current_setting('race.version')::int);
select pg_sleep(0.1);
commit;
