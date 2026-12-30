-- One checkout session per worker, each reserving one unit for its own order,
-- as the trusted checkout server role. Losers receive status 'insufficient'.
begin;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select public.commerce_reserve_order_inventory(('c8400000-0000-4000-8000-00000000000' || :'worker')::uuid, 30);
commit;
