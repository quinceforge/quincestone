-- Checkout reservations: atomic reserve, expiry, cancellation release, capture
-- conversion, refund hook and reconciliation. Synthetic fixtures, rolled back.
-- The cross-session race is in supabase/tests/concurrency/inventory_last_units.
begin;

insert into auth.users(id, email) values
  ('b7000000-0000-4000-8000-000000000001', 'admin@example.invalid'),
  ('b7000000-0000-4000-8000-000000000002', 'operator@example.invalid'),
  ('b7000000-0000-4000-8000-000000000003', 'customer@example.invalid');
insert into public.platform_admins(user_id, role, active) values
  ('b7000000-0000-4000-8000-000000000001', 'admin', true),
  ('b7000000-0000-4000-8000-000000000002', 'operator', true);
insert into public.commerce_customers(id, auth_user_id, name, email) values
  ('b7600000-0000-4000-8000-000000000001', 'b7000000-0000-4000-8000-000000000003', 'Synthetic Customer', 'customer@example.invalid');
insert into public.commerce_products(id, slug, name, collection) values
  ('b7100000-0000-4000-8000-000000000001', 'qs-synthetic-reservation-fixture', 'Synthetic reservation fixture', 'drive');
insert into public.commerce_variants(id, product_id, sku, status, price_amount, currency, inventory_policy) values
  ('b7200000-0000-4000-8000-000000000001', 'b7100000-0000-4000-8000-000000000001', 'QS-SYN-RES-STOCK', 'active', 1000, 'NGN', 'manual'),
  ('b7200000-0000-4000-8000-000000000002', 'b7100000-0000-4000-8000-000000000001', 'QS-SYN-RES-DROPSHIP', 'active', 1000, 'NGN', 'supplier');

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'b7000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select set_config('qs.test.a', public.commerce_create_stock_location('syn-res-a', 'Synthetic A', 'warehouse', 'NG', 10, true)::text, true);
select set_config('qs.test.b', public.commerce_create_stock_location('syn-res-b', 'Synthetic B', 'warehouse', 'NG', 20, true)::text, true);
select set_config('request.jwt.claims', json_build_object('sub', 'b7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select public.commerce_record_inventory_count('b7200000-0000-4000-8000-000000000001', current_setting('qs.test.a')::uuid, 2, 'Synthetic count A', 'b7300000-0000-4000-8000-000000000001');
select public.commerce_record_inventory_count('b7200000-0000-4000-8000-000000000001', current_setting('qs.test.b')::uuid, 2, 'Synthetic count B', 'b7300000-0000-4000-8000-000000000002');
reset role;

insert into public.commerce_orders(id, customer_id, email, subtotal_amount, total_amount, currency, status) values
  ('b7400000-0000-4000-8000-000000000001', 'b7600000-0000-4000-8000-000000000001', 'customer@example.invalid', 4000, 4000, 'NGN', 'pending_payment'),
  ('b7400000-0000-4000-8000-000000000002', null, 'guest-two@example.invalid', 2000, 2000, 'NGN', 'pending_payment'),
  ('b7400000-0000-4000-8000-000000000003', null, 'guest-three@example.invalid', 1000, 1000, 'NGN', 'pending_payment'),
  ('b7400000-0000-4000-8000-000000000004', null, 'guest-four@example.invalid', 1000, 1000, 'NGN', 'paid');
insert into public.commerce_order_items(id, order_id, variant_id, sku, product_name, quantity, unit_price_amount, line_total_amount, currency) values
  ('b7500000-0000-4000-8000-000000000001', 'b7400000-0000-4000-8000-000000000001', 'b7200000-0000-4000-8000-000000000001', 'QS-SYN-RES-STOCK', 'Synthetic', 3, 1000, 3000, 'NGN'),
  ('b7500000-0000-4000-8000-000000000002', 'b7400000-0000-4000-8000-000000000001', 'b7200000-0000-4000-8000-000000000002', 'QS-SYN-RES-DROPSHIP', 'Synthetic', 1, 1000, 1000, 'NGN'),
  ('b7500000-0000-4000-8000-000000000003', 'b7400000-0000-4000-8000-000000000002', 'b7200000-0000-4000-8000-000000000001', 'QS-SYN-RES-STOCK', 'Synthetic', 2, 1000, 2000, 'NGN'),
  ('b7500000-0000-4000-8000-000000000004', 'b7400000-0000-4000-8000-000000000003', 'b7200000-0000-4000-8000-000000000001', 'QS-SYN-RES-STOCK', 'Synthetic', 1, 1000, 1000, 'NGN'),
  ('b7500000-0000-4000-8000-000000000005', 'b7400000-0000-4000-8000-000000000004', 'b7200000-0000-4000-8000-000000000001', 'QS-SYN-RES-STOCK', 'Synthetic', 1, 1000, 1000, 'NGN');

-- Only the trusted checkout server may reserve.
set local role anon;
do $$ begin
  perform public.commerce_reserve_order_inventory('b7400000-0000-4000-8000-000000000001', 30);
  raise exception 'anon reserved';
exception when insufficient_privilege then null; end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'b7000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
do $$ begin
  perform public.commerce_reserve_order_inventory('b7400000-0000-4000-8000-000000000001', 30);
  raise exception 'customer reserved';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform public.commerce_payment_captured('b7400000-0000-4000-8000-000000000001');
  raise exception 'customer invoked the capture hook';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform public.commerce_release_order_reservations('b7400000-0000-4000-8000-000000000001', 'cancelled');
  raise exception 'customer released stock';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claims', json_build_object('sub', 'b7000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
do $$ begin
  perform public.commerce_reserve_order_inventory('b7400000-0000-4000-8000-000000000001', 30);
  raise exception 'admin session reserved directly';
exception when insufficient_privilege then null; end $$;
reset role;

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
do $$ declare r jsonb; begin
  r := public.commerce_reserve_order_inventory('b7400000-0000-4000-8000-000000000001', 30);
  if r->>'status' <> 'reserved' then raise exception 'reserve failed: %', r; end if;
  -- Idempotent: repeating tops up nothing.
  r := public.commerce_reserve_order_inventory('b7400000-0000-4000-8000-000000000001', 30);
  if r->>'status' <> 'reserved' then raise exception 'repeat reserve failed: %', r; end if;
  -- All-or-nothing: two units requested, one free.
  r := public.commerce_reserve_order_inventory('b7400000-0000-4000-8000-000000000002', 30);
  if r->>'status' <> 'insufficient' or (r->'shortfall'->0->>'missing')::int <> 1 then raise exception 'shortfall not reported: %', r; end if;
  begin perform public.commerce_reserve_order_inventory('b7400000-0000-4000-8000-000000000004', 30);
    raise exception 'paid order reserved again'; exception when invalid_parameter_value then null; end;
  begin perform public.commerce_reserve_order_inventory('b7400000-0000-4000-8000-000000000001', 600);
    raise exception 'unbounded hold accepted'; exception when invalid_parameter_value then null; end;
end $$;
reset role;

do $$ declare v uuid := 'b7200000-0000-4000-8000-000000000001'; begin
  if (select count(*) from public.commerce_inventory_reservations where order_id = 'b7400000-0000-4000-8000-000000000001') <> 2
     or exists(select 1 from public.commerce_inventory_reservations where variant_id = 'b7200000-0000-4000-8000-000000000002') then
    raise exception 'unexpected reservation rows';
  end if;
  if (select reserved from public.commerce_inventory_levels where variant_id = v and location_id = current_setting('qs.test.a')::uuid) <> 2
     or (select reserved from public.commerce_inventory_levels where variant_id = v and location_id = current_setting('qs.test.b')::uuid) <> 1 then
    raise exception 'allocation did not follow location priority';
  end if;
  if exists(select 1 from public.commerce_inventory_reservations where order_id = 'b7400000-0000-4000-8000-000000000002') then
    raise exception 'insufficient reservation left partial holds';
  end if;
  if (select available from public.commerce_inventory where variant_id = v) <> 1 then
    raise exception 'projection availability wrong';
  end if;
end $$;

-- Expiry: the sweeper releases holds past their deadline and records the signal.
update public.commerce_inventory_reservations set expires_at = now() - interval '1 minute'
  where order_id = 'b7400000-0000-4000-8000-000000000001';
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
do $$ declare n int; r jsonb; begin
  n := public.commerce_expire_inventory_reservations(500);
  if n <> 2 then raise exception 'expected 2 expired holds, released %', n; end if;
  r := public.commerce_reserve_order_inventory('b7400000-0000-4000-8000-000000000002', 30);
  if r->>'status' <> 'reserved' then raise exception 'freed stock not reservable: %', r; end if;
end $$;
reset role;
do $$ begin
  if exists(select 1 from public.commerce_inventory_reservations where order_id = 'b7400000-0000-4000-8000-000000000001' and status <> 'released') then
    raise exception 'expired holds not released';
  end if;
  if not exists(select 1 from public.commerce_operational_exceptions where kind = 'reservation_expired'
      and order_id = 'b7400000-0000-4000-8000-000000000001' and (details->>'released_units')::int = 3) then
    raise exception 'expiry exception missing';
  end if;
end $$;

-- Capture after expiry: the hook re-allocates what it can, never fails the
-- payment transaction, and raises a critical exception for the remainder.
update public.commerce_orders set status = 'fulfillment_required', paid_at = now()
  where id in ('b7400000-0000-4000-8000-000000000001', 'b7400000-0000-4000-8000-000000000002');
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
do $$ declare r jsonb; begin
  r := public.commerce_payment_captured('b7400000-0000-4000-8000-000000000001');
  if r->>'status' <> 'converted_with_shortfall' or (r->'shortfall'->0->>'missing')::int <> 1 then raise exception 'capture shortfall not reported: %', r; end if;
  r := public.commerce_payment_captured('b7400000-0000-4000-8000-000000000002');
  if r->>'status' <> 'converted' then raise exception 'capture conversion failed: %', r; end if;
  r := public.commerce_payment_captured('b7400000-0000-4000-8000-000000000002');
  if r->>'status' <> 'converted' then raise exception 'capture hook not idempotent: %', r; end if;
  if public.commerce_payment_captured('b7900000-0000-4000-8000-000000000099')->>'status' <> 'order_not_found' then
    raise exception 'unknown order not reported';
  end if;
end $$;
reset role;
do $$ begin
  if (select coalesce(sum(quantity), 0) from public.commerce_inventory_reservations where order_id = 'b7400000-0000-4000-8000-000000000001' and status = 'converted') <> 2
     or (select coalesce(sum(quantity), 0) from public.commerce_inventory_reservations where order_id = 'b7400000-0000-4000-8000-000000000002' and status = 'converted') <> 2
     or exists(select 1 from public.commerce_inventory_reservations where status = 'active') then
    raise exception 'conversion state wrong';
  end if;
  if not exists(select 1 from public.commerce_operational_exceptions where kind = 'capture_without_reservation'
      and severity = 'critical' and order_id = 'b7400000-0000-4000-8000-000000000001') then
    raise exception 'capture shortfall exception missing';
  end if;
  if (select count(*) from public.commerce_fulfillments where order_id in ('b7400000-0000-4000-8000-000000000001','b7400000-0000-4000-8000-000000000002') and status = 'required') <> 2 then
    raise exception 'capture did not open fulfillment';
  end if;
end $$;

-- Release: abandoned checkout releases active holds; converted holds survive
-- a payment_failed signal while the order is still open.
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'b7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select public.commerce_record_inventory_count('b7200000-0000-4000-8000-000000000001', current_setting('qs.test.b')::uuid, 3, 'Synthetic top-up count', 'b7300000-0000-4000-8000-000000000003');
reset role;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
do $$ declare r jsonb; n int; begin
  r := public.commerce_reserve_order_inventory('b7400000-0000-4000-8000-000000000003', 30);
  if r->>'status' <> 'reserved' then raise exception 'reserve O3 failed: %', r; end if;
  n := public.commerce_release_order_reservations('b7400000-0000-4000-8000-000000000003', 'checkout_abandoned');
  if n <> 1 then raise exception 'abandoned release count %', n; end if;
  n := public.commerce_release_order_reservations('b7400000-0000-4000-8000-000000000002', 'payment_failed');
  if n <> 0 then raise exception 'captured hold released on an open order'; end if;
  begin perform public.commerce_release_order_reservations('b7400000-0000-4000-8000-000000000003', 'whatever');
    raise exception 'unknown release reason accepted'; exception when invalid_parameter_value then null; end;
end $$;
reset role;

-- Refund hook: a full refund before shipment releases captured stock and
-- cancels the fulfillment; a partial refund asks for review.
update public.commerce_orders set status = 'refunded' where id = 'b7400000-0000-4000-8000-000000000002';
insert into public.commerce_payments(id, order_id, amount, currency, status) values
  ('b7700000-0000-4000-8000-000000000001', 'b7400000-0000-4000-8000-000000000002', 2000, 'NGN', 'refunded'),
  ('b7700000-0000-4000-8000-000000000002', 'b7400000-0000-4000-8000-000000000001', 4000, 'NGN', 'partially_refunded');
insert into public.commerce_refunds(id, order_id, payment_id, amount, currency, status) values
  ('b7800000-0000-4000-8000-000000000001', 'b7400000-0000-4000-8000-000000000002', 'b7700000-0000-4000-8000-000000000001', 2000, 'NGN', 'succeeded'),
  ('b7800000-0000-4000-8000-000000000002', 'b7400000-0000-4000-8000-000000000001', 'b7700000-0000-4000-8000-000000000002', 500, 'NGN', 'succeeded');
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
do $$ declare r jsonb; begin
  begin perform public.commerce_refund_recorded('b7400000-0000-4000-8000-000000000002', 'b7800000-0000-4000-8000-000000000002', null);
    raise exception 'foreign refund accepted'; exception when invalid_parameter_value then null; end;
  r := public.commerce_refund_recorded('b7400000-0000-4000-8000-000000000002', 'b7800000-0000-4000-8000-000000000001', null);
  if r->>'status' <> 'stock_released' or (r->>'released')::int <> 1 then raise exception 'full refund did not release: %', r; end if;
  r := public.commerce_refund_recorded('b7400000-0000-4000-8000-000000000001', 'b7800000-0000-4000-8000-000000000002', null);
  if r->>'status' <> 'review_required' then raise exception 'partial refund not flagged: %', r; end if;
end $$;
reset role;
do $$ begin
  if (select status from public.commerce_fulfillments where order_id = 'b7400000-0000-4000-8000-000000000002') <> 'cancelled' then
    raise exception 'refunded fulfillment not cancelled';
  end if;
  if not exists(select 1 from public.commerce_operational_exceptions where kind = 'refund_requires_review'
      and order_id = 'b7400000-0000-4000-8000-000000000001') then
    raise exception 'partial refund exception missing';
  end if;
end $$;

-- Ledger invariants after the whole sequence, checked by the detector too.
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
do $$ begin
  if public.commerce_detect_inventory_mismatches() <> 0 then raise exception 'ledger drifted'; end if;
end $$;
reset role;
do $$ begin
  if exists(
    select 1 from public.commerce_inventory_levels l
    where l.on_hand <> (select coalesce(sum(m.quantity_delta), 0) from public.commerce_inventory_movements m
                        where m.variant_id = l.variant_id and m.location_id = l.location_id)
       or l.reserved <> (select coalesce(sum(r.quantity), 0) from public.commerce_inventory_reservations r
                        where r.variant_id = l.variant_id and r.location_id = l.location_id and r.status in ('active','converted'))
       or l.on_hand < 0 or l.reserved > l.on_hand) then
    raise exception 'level invariant broken';
  end if;
  -- Customers never see stock or holds, even for their own order.
  if has_table_privilege('authenticated', 'public.commerce_inventory_reservations', 'SELECT')
     or has_function_privilege('authenticated', 'public.commerce_reserve_order_inventory(uuid,integer)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.commerce_payment_captured(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.commerce_refund_recorded(uuid,uuid,uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.commerce_expire_inventory_reservations(integer)', 'EXECUTE') then
    raise exception 'unexpected privilege';
  end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'b7000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
do $$ begin
  perform public.commerce_expire_inventory_reservations(10);
  raise exception 'customer swept reservations';
exception when insufficient_privilege then null; end $$;
reset role;

rollback;
