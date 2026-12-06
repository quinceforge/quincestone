-- Expected failures are part of the race; keep going through every deal.
\set ON_ERROR_STOP off
set role authenticated;
select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub',
  case when :worker % 2 = 1 then 'b2000000-0000-4000-8000-000000000003'
       when :worker % 4 = 0 then 'b2000000-0000-4000-8000-000000000002'
       else 'b2000000-0000-4000-8000-000000000004' end)::text, false);
begin;
select case when :worker % 2 = 1
  then public.accept_deal_offer((select o.id from public.deal_offers o join public.deals d on d.id = o.deal_id
         where d.title = 'qde-race-accept-counter-1' and o.version = 1), 1)
  else public.create_deal_counteroffer((select id from public.deals where title = 'qde-race-accept-counter-1'),
         (select o.id from public.deal_offers o join public.deals d on d.id = o.deal_id
          where d.title = 'qde-race-accept-counter-1' and o.version = 1), 1, 10000 + :worker * 100)
  end;
select pg_sleep(0.1);
commit;
begin;
select case when :worker % 2 = 1
  then public.accept_deal_offer((select o.id from public.deal_offers o join public.deals d on d.id = o.deal_id
         where d.title = 'qde-race-accept-counter-2' and o.version = 1), 1)
  else public.create_deal_counteroffer((select id from public.deals where title = 'qde-race-accept-counter-2'),
         (select o.id from public.deal_offers o join public.deals d on d.id = o.deal_id
          where d.title = 'qde-race-accept-counter-2' and o.version = 1), 1, 10000 + :worker * 100)
  end;
select pg_sleep(0.1);
commit;
begin;
select case when :worker % 2 = 1
  then public.accept_deal_offer((select o.id from public.deal_offers o join public.deals d on d.id = o.deal_id
         where d.title = 'qde-race-accept-counter-3' and o.version = 1), 1)
  else public.create_deal_counteroffer((select id from public.deals where title = 'qde-race-accept-counter-3'),
         (select o.id from public.deal_offers o join public.deals d on d.id = o.deal_id
          where d.title = 'qde-race-accept-counter-3' and o.version = 1), 1, 10000 + :worker * 100)
  end;
select pg_sleep(0.1);
commit;
begin;
select case when :worker % 2 = 1
  then public.accept_deal_offer((select o.id from public.deal_offers o join public.deals d on d.id = o.deal_id
         where d.title = 'qde-race-accept-counter-4' and o.version = 1), 1)
  else public.create_deal_counteroffer((select id from public.deals where title = 'qde-race-accept-counter-4'),
         (select o.id from public.deal_offers o join public.deals d on d.id = o.deal_id
          where d.title = 'qde-race-accept-counter-4' and o.version = 1), 1, 10000 + :worker * 100)
  end;
select pg_sleep(0.1);
commit;
