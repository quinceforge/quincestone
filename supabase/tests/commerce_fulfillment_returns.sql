-- Fulfillment state machine with shipment ledger movements, and governed
-- customer returns with operator decisions and restock. Synthetic, rolled back.
begin;

insert into auth.users(id, email) values
  ('e7000000-0000-4000-8000-000000000001', 'admin@example.invalid'),
  ('e7000000-0000-4000-8000-000000000002', 'operator@example.invalid'),
  ('e7000000-0000-4000-8000-000000000003', 'customer-a@example.invalid'),
  ('e7000000-0000-4000-8000-000000000004', 'customer-b@example.invalid');
insert into public.platform_admins(user_id, role, active) values
  ('e7000000-0000-4000-8000-000000000001', 'admin', true),
  ('e7000000-0000-4000-8000-000000000002', 'operator', true);
insert into public.commerce_customers(id, auth_user_id, name, email) values
  ('e7600000-0000-4000-8000-000000000001', 'e7000000-0000-4000-8000-000000000003', 'Synthetic Customer A', 'customer-a@example.invalid'),
  ('e7600000-0000-4000-8000-000000000002', 'e7000000-0000-4000-8000-000000000004', 'Synthetic Customer B', 'customer-b@example.invalid');
insert into public.commerce_products(id, slug, name, collection) values
  ('e7100000-0000-4000-8000-000000000001', 'qs-synthetic-fulfillment-fixture', 'Synthetic fulfillment fixture', 'drive');
insert into public.commerce_variants(id, product_id, sku, status, price_amount, currency, inventory_policy) values
  ('e7200000-0000-4000-8000-000000000001', 'e7100000-0000-4000-8000-000000000001', 'QS-SYN-FUL-1', 'active', 1000, 'NGN', 'manual');

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'e7000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select set_config('qs.test.loc', public.commerce_create_stock_location('syn-ful-main', 'Synthetic fulfillment location', 'warehouse', 'NG', 10, true)::text, true);
select set_config('request.jwt.claims', json_build_object('sub', 'e7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select public.commerce_record_inventory_count('e7200000-0000-4000-8000-000000000001', current_setting('qs.test.loc')::uuid, 5,
  'Synthetic opening count', 'e7300000-0000-4000-8000-000000000001');
reset role;

insert into public.commerce_orders(id, customer_id, email, subtotal_amount, total_amount, currency, status) values
  ('e7400000-0000-4000-8000-000000000001', 'e7600000-0000-4000-8000-000000000001', 'customer-a@example.invalid', 2000, 2000, 'NGN', 'pending_payment'),
  ('e7400000-0000-4000-8000-000000000002', 'e7600000-0000-4000-8000-000000000001', 'customer-a@example.invalid', 1000, 1000, 'NGN', 'pending_payment');
insert into public.commerce_order_items(id, order_id, variant_id, sku, product_name, quantity, unit_price_amount, line_total_amount, currency) values
  ('e7500000-0000-4000-8000-000000000001', 'e7400000-0000-4000-8000-000000000001', 'e7200000-0000-4000-8000-000000000001', 'QS-SYN-FUL-1', 'Synthetic', 2, 1000, 2000, 'NGN'),
  ('e7500000-0000-4000-8000-000000000002', 'e7400000-0000-4000-8000-000000000002', 'e7200000-0000-4000-8000-000000000001', 'QS-SYN-FUL-1', 'Synthetic', 1, 1000, 1000, 'NGN');

-- Checkout reserves, the payment workstream captures (simulated as service_role
-- plus the order status the webhook writes), which opens the fulfillment.
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select public.commerce_reserve_order_inventory('e7400000-0000-4000-8000-000000000001', 30);
select public.commerce_payment_captured('e7400000-0000-4000-8000-000000000001');
reset role;
update public.commerce_orders set status = 'fulfillment_required' where id = 'e7400000-0000-4000-8000-000000000001';
select set_config('qs.test.ful', (select id::text from public.commerce_fulfillments where order_id = 'e7400000-0000-4000-8000-000000000001'), true);

-- Customers cannot drive fulfillment or write fulfillment rows.
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'e7000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
do $$ begin
  begin perform public.commerce_transition_fulfillment(current_setting('qs.test.ful')::uuid, 'required', 'reviewing', null, null, null, null);
    raise exception 'customer transitioned a fulfillment'; exception when insufficient_privilege then null; end;
  begin update public.commerce_fulfillments set status = 'shipped' where order_id = 'e7400000-0000-4000-8000-000000000001';
    raise exception 'customer updated a fulfillment'; exception when insufficient_privilege then null; end;
  begin insert into public.commerce_fulfillments(order_id) values ('e7400000-0000-4000-8000-000000000002');
    raise exception 'customer inserted a fulfillment'; exception when insufficient_privilege then null; end;
  if (select count(*) from public.commerce_fulfillments) <> 1 then raise exception 'customer cannot see own fulfillment'; end if;
  begin perform public.commerce_request_return('e7400000-0000-4000-8000-000000000001',
      '[{"order_item_id":"e7500000-0000-4000-8000-000000000001","quantity":1}]'::jsonb, 'Synthetic reason before shipping', gen_random_uuid());
    raise exception 'return accepted before shipment'; exception when invalid_parameter_value then null; end;
end $$;

-- Operator walks the state machine; shipping consumes the captured holds once.
select set_config('request.jwt.claims', json_build_object('sub', 'e7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
do $$ declare f uuid := current_setting('qs.test.ful')::uuid; r jsonb; begin
  begin perform public.commerce_transition_fulfillment(f, 'required', 'shipped', 'Synthetic Carrier', null, null, null);
    raise exception 'skipped review'; exception when invalid_parameter_value then null; end;
  perform public.commerce_transition_fulfillment(f, 'required', 'reviewing', null, null, null, null);
  begin perform public.commerce_transition_fulfillment(f, 'required', 'reviewing', null, null, null, null);
    raise exception 'stale fulfillment transition accepted'; exception when serialization_failure then null; end;
  perform public.commerce_transition_fulfillment(f, 'reviewing', 'approved', null, null, null, null);
  perform public.commerce_transition_fulfillment(f, 'approved', 'processing', null, null, null, null);
  begin perform public.commerce_transition_fulfillment(f, 'processing', 'shipped', null, null, null, null);
    raise exception 'shipped without carrier'; exception when invalid_parameter_value then null; end;
  begin perform public.commerce_transition_fulfillment(f, 'processing', 'shipped', 'Synthetic Carrier', 'SYN123', 'http://tracking.example.invalid/x', null);
    raise exception 'non-https tracking accepted'; exception when invalid_parameter_value then null; end;
  begin perform public.commerce_transition_fulfillment(f, 'processing', 'cancelled', null, null, null, 'short');
    raise exception 'cancelled without reason'; exception when invalid_parameter_value then null; end;
  r := public.commerce_transition_fulfillment(f, 'processing', 'shipped', 'Synthetic Carrier', 'SYN123', 'https://tracking.example.invalid/SYN123', null);
  if (r->>'shipped_units')::int <> 2 then raise exception 'shipment wrong: %', r; end if;
  begin perform public.commerce_transition_fulfillment(f, 'shipped', 'cancelled', null, null, null, 'Synthetic late cancellation');
    raise exception 'shipped fulfillment cancelled'; exception when invalid_parameter_value then null; end;
end $$;
reset role;

do $$ declare loc uuid := current_setting('qs.test.loc')::uuid; begin
  if (select on_hand from public.commerce_inventory_levels where variant_id = 'e7200000-0000-4000-8000-000000000001' and location_id = loc) <> 3
     or (select reserved from public.commerce_inventory_levels where variant_id = 'e7200000-0000-4000-8000-000000000001' and location_id = loc) <> 0 then
    raise exception 'shipment did not consume stock exactly';
  end if;
  if (select count(*) from public.commerce_inventory_movements where reason = 'fulfillment_shipment') <> 1
     or (select quantity_delta from public.commerce_inventory_movements where reason = 'fulfillment_shipment') <> -2 then
    raise exception 'shipment movement wrong';
  end if;
  if exists(select 1 from public.commerce_inventory_reservations where order_id = 'e7400000-0000-4000-8000-000000000001' and status <> 'fulfilled') then
    raise exception 'holds not marked fulfilled';
  end if;
  if (select status from public.commerce_orders where id = 'e7400000-0000-4000-8000-000000000001') <> 'fulfilled'
     or (select human_approved_by from public.commerce_fulfillments where id = current_setting('qs.test.ful')::uuid) <> 'e7000000-0000-4000-8000-000000000002' then
    raise exception 'order or approval evidence not recorded';
  end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'e7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select public.commerce_transition_fulfillment(current_setting('qs.test.ful')::uuid, 'shipped', 'delivered', null, null, null, null);

-- Another customer cannot request a return on this order.
select set_config('request.jwt.claims', json_build_object('sub', 'e7000000-0000-4000-8000-000000000004', 'role', 'authenticated')::text, true);
do $$ begin
  perform public.commerce_request_return('e7400000-0000-4000-8000-000000000001',
    '[{"order_item_id":"e7500000-0000-4000-8000-000000000001","quantity":1}]'::jsonb, 'Synthetic reason from another customer', gen_random_uuid());
  raise exception 'other customer requested a return';
exception when insufficient_privilege then null; end $$;

-- The owner requests a bounded, idempotent return; direct writes stay closed.
select set_config('request.jwt.claims', json_build_object('sub', 'e7000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
do $$ declare first uuid; again uuid; begin
  begin perform public.commerce_request_return('e7400000-0000-4000-8000-000000000001',
      '[{"order_item_id":"e7500000-0000-4000-8000-000000000001","quantity":3}]'::jsonb, 'Synthetic reason too many units', gen_random_uuid());
    raise exception 'over-quantity return accepted'; exception when invalid_parameter_value then null; end;
  begin perform public.commerce_request_return('e7400000-0000-4000-8000-000000000001',
      '[{"order_item_id":"e7500000-0000-4000-8000-000000000001","quantity":1}]'::jsonb, 'short', gen_random_uuid());
    raise exception 'short reason accepted'; exception when invalid_parameter_value then null; end;
  begin perform public.commerce_request_return('e7400000-0000-4000-8000-000000000001',
      '[{"order_item_id":"e7500000-0000-4000-8000-000000000002","quantity":1}]'::jsonb, 'Synthetic reason wrong order line', gen_random_uuid());
    raise exception 'foreign order line accepted'; exception when invalid_parameter_value then null; end;
  begin perform public.commerce_request_return('e7400000-0000-4000-8000-000000000002',
      '[{"order_item_id":"e7500000-0000-4000-8000-000000000002","quantity":1}]'::jsonb, 'Synthetic reason unpaid order', gen_random_uuid());
    raise exception 'unshipped order return accepted'; exception when invalid_parameter_value then null; end;
  first := public.commerce_request_return('e7400000-0000-4000-8000-000000000001',
    '[{"order_item_id":"e7500000-0000-4000-8000-000000000001","quantity":1}]'::jsonb, 'Synthetic reason: arrived scratched', 'e7700000-0000-4000-8000-000000000001');
  again := public.commerce_request_return('e7400000-0000-4000-8000-000000000001',
    '[{"order_item_id":"e7500000-0000-4000-8000-000000000001","quantity":1}]'::jsonb, 'Synthetic reason: arrived scratched', 'e7700000-0000-4000-8000-000000000001');
  if first <> again then raise exception 'return replay created a duplicate'; end if;
  perform set_config('qs.test.ret', first::text, true);
  begin perform public.commerce_request_return('e7400000-0000-4000-8000-000000000001',
      '[{"order_item_id":"e7500000-0000-4000-8000-000000000001","quantity":2}]'::jsonb, 'Synthetic reason second return', gen_random_uuid());
    raise exception 'returned more than ordered across requests'; exception when invalid_parameter_value then null; end;
  if (select count(*) from public.commerce_returns) <> 1
     or (select status from public.commerce_returns where id = first) <> 'requested'
     or (select quantity from public.commerce_return_items where return_id = first) <> 1 then
    raise exception 'customer cannot read own return';
  end if;
  begin perform notes from public.commerce_returns; raise exception 'customer read internal notes'; exception when insufficient_privilege then null; end;
  begin insert into public.commerce_returns(order_id, customer_id, reason) values ('e7400000-0000-4000-8000-000000000001', 'e7600000-0000-4000-8000-000000000001', 'Synthetic direct insert');
    raise exception 'direct return insert allowed'; exception when insufficient_privilege then null; end;
  begin update public.commerce_returns set status = 'approved' where id = first;
    raise exception 'direct return update allowed'; exception when insufficient_privilege then null; end;
  begin perform public.commerce_transition_return(first, 'requested', 'approved', 'Synthetic self approval');
    raise exception 'customer approved own return'; exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims', json_build_object('sub', 'e7000000-0000-4000-8000-000000000004', 'role', 'authenticated')::text, true);
do $$ begin
  if (select count(*) from public.commerce_returns) <> 0 or (select count(*) from public.commerce_return_items) <> 0 then
    raise exception 'other customer sees the return';
  end if;
end $$;

-- Operator decides and receives with restock into the ledger.
select set_config('request.jwt.claims', json_build_object('sub', 'e7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
do $$ declare ret uuid := current_setting('qs.test.ret')::uuid; loc uuid := current_setting('qs.test.loc')::uuid; r jsonb; begin
  begin perform public.commerce_receive_return(ret, 'requested', loc, '[]'::jsonb, null);
    raise exception 'undecided return received'; exception when invalid_parameter_value then null; end;
  begin perform public.commerce_transition_return(ret, 'requested', 'approved', 'short');
    raise exception 'approval without note'; exception when invalid_parameter_value then null; end;
  perform public.commerce_transition_return(ret, 'requested', 'approved', 'Synthetic approval: photos match the reason');
  begin perform public.commerce_transition_return(ret, 'requested', 'rejected', 'Synthetic stale rejection');
    raise exception 'stale return decision accepted'; exception when serialization_failure then null; end;
  begin perform public.commerce_receive_return(ret, 'approved', loc,
      '[{"order_item_id":"e7500000-0000-4000-8000-000000000001","quantity":2}]'::jsonb, null);
    raise exception 'restocked more than returned'; exception when invalid_parameter_value then null; end;
  r := public.commerce_receive_return(ret, 'approved', loc,
    '[{"order_item_id":"e7500000-0000-4000-8000-000000000001","quantity":1}]'::jsonb, 'Synthetic inspection: resellable');
  if (r->>'restocked_units')::int <> 1 or r->>'disposition' <> 'restocked' then raise exception 'receive wrong: %', r; end if;
  begin perform public.commerce_receive_return(ret, 'approved', loc,
      '[{"order_item_id":"e7500000-0000-4000-8000-000000000001","quantity":1}]'::jsonb, null);
    raise exception 'return received twice'; exception when serialization_failure then null; end;
  perform public.commerce_transition_return(ret, 'received', 'refund_pending', null);
end $$;
reset role;

do $$ declare loc uuid := current_setting('qs.test.loc')::uuid; ret uuid := current_setting('qs.test.ret')::uuid; begin
  if (select on_hand from public.commerce_inventory_levels where variant_id = 'e7200000-0000-4000-8000-000000000001' and location_id = loc) <> 4
     or (select count(*) from public.commerce_inventory_movements where reason = 'return_restock' and reference_id = ret) <> 1 then
    raise exception 'restock did not post exactly once';
  end if;
  if (select restocked_quantity from public.commerce_return_items where return_id = ret) <> 1
     or (select status from public.commerce_returns where id = ret) <> 'refund_pending'
     or (select decided_by from public.commerce_returns where id = ret) <> 'e7000000-0000-4000-8000-000000000002'
     or (select received_location_id from public.commerce_returns where id = ret) <> loc then
    raise exception 'return evidence incomplete';
  end if;
  if (select count(*) from public.commerce_audit_events where resource_type = 'return' and resource_id = ret::text) <> 4
     or (select count(*) from public.commerce_audit_events where resource_type = 'fulfillment') <> 5 then
    raise exception 'audit incomplete';
  end if;
end $$;

set local role anon;
do $$ begin
  begin perform 1 from public.commerce_returns; raise exception 'anon read returns'; exception when insufficient_privilege then null; end;
  begin perform public.commerce_request_return(gen_random_uuid(), '[]'::jsonb, 'Synthetic anon reason', gen_random_uuid());
    raise exception 'anon requested a return'; exception when insufficient_privilege then null; end;
  begin perform public.commerce_transition_fulfillment(gen_random_uuid(), 'required', 'reviewing', null, null, null, null);
    raise exception 'anon transitioned a fulfillment'; exception when insufficient_privilege then null; end;
end $$;
reset role;

rollback;
