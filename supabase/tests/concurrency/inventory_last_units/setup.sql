-- Eight checkout sessions race for the last three units of one variant.
-- Committed fixture in the disposable CI database; ids are unique to this test.
-- Synthetic only: no real product, location or stock.
insert into auth.users(id, email) values ('c8000000-0000-4000-8000-000000000001', 'race-operator@example.invalid');
insert into public.platform_admins(user_id, role, active) values ('c8000000-0000-4000-8000-000000000001', 'admin', true);
insert into public.commerce_products(id, slug, name, collection)
  values ('c8100000-0000-4000-8000-000000000001', 'qs-synthetic-race-fixture', 'Synthetic race fixture', 'travel');
insert into public.commerce_variants(id, product_id, sku, status, price_amount, currency)
  values ('c8200000-0000-4000-8000-000000000001', 'c8100000-0000-4000-8000-000000000001', 'QS-SYN-RACE-1', 'active', 1000, 'NGN');
insert into public.commerce_orders(id, email, subtotal_amount, total_amount, currency, status)
  select ('c8400000-0000-4000-8000-00000000000' || n)::uuid, 'race-' || n || '@example.invalid', 1000, 1000, 'NGN', 'pending_payment'
  from generate_series(1, 8) n;
insert into public.commerce_order_items(order_id, variant_id, sku, product_name, quantity, unit_price_amount, line_total_amount, currency)
  select ('c8400000-0000-4000-8000-00000000000' || n)::uuid, 'c8200000-0000-4000-8000-000000000001', 'QS-SYN-RACE-1',
    'Synthetic race fixture', 1, 1000, 1000, 'NGN'
  from generate_series(1, 8) n;
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'c8000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select set_config('qs.race.location', public.commerce_create_stock_location('syn-race', 'Synthetic race location', 'warehouse', 'NG', 10, true)::text, true);
select public.commerce_record_inventory_count('c8200000-0000-4000-8000-000000000001', current_setting('qs.race.location')::uuid,
  3, 'Synthetic race opening count', 'c8300000-0000-4000-8000-000000000001');
commit;
