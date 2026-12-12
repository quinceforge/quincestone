-- Supplier verification evidence, purchase orders and receiving into the ledger.
-- Synthetic suppliers and stock only; rolled back. Real roles throughout.
begin;

insert into auth.users(id, email) values
  ('d7000000-0000-4000-8000-000000000001', 'admin@example.invalid'),
  ('d7000000-0000-4000-8000-000000000002', 'operator@example.invalid'),
  ('d7000000-0000-4000-8000-000000000003', 'customer@example.invalid');
insert into public.platform_admins(user_id, role, active) values
  ('d7000000-0000-4000-8000-000000000001', 'admin', true),
  ('d7000000-0000-4000-8000-000000000002', 'operator', true);
insert into public.commerce_suppliers(id, name, platform, status) values
  ('d7800000-0000-4000-8000-000000000001', 'Synthetic Supplier One', 'synthetic', 'approved'),
  ('d7800000-0000-4000-8000-000000000002', 'Synthetic Supplier Two', 'synthetic', 'review');
insert into public.commerce_products(id, slug, name, collection) values
  ('d7100000-0000-4000-8000-000000000001', 'qs-synthetic-po-fixture', 'Synthetic PO fixture', 'home-outdoor');
insert into public.commerce_variants(id, product_id, sku, status, price_amount, currency) values
  ('d7200000-0000-4000-8000-000000000001', 'd7100000-0000-4000-8000-000000000001', 'QS-SYN-PO-1', 'active', 1000, 'NGN'),
  ('d7200000-0000-4000-8000-000000000002', 'd7100000-0000-4000-8000-000000000001', 'QS-SYN-PO-2', 'draft', null, 'NGN');

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'd7000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select set_config('qs.test.loc', public.commerce_create_stock_location('syn-po-main', 'Synthetic PO location', 'warehouse', 'NG', 10, true)::text, true);

-- Verification evidence: operator only, idempotent, failures surface as exceptions.
select set_config('request.jwt.claims', json_build_object('sub', 'd7000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
do $$ begin
  perform public.commerce_record_supplier_verification('d7800000-0000-4000-8000-000000000001', 'document_review',
    'synthetic-evidence-ref-1', 'verified', null, null, 'd7300000-0000-4000-8000-000000000001');
  raise exception 'customer recorded supplier evidence';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claims', json_build_object('sub', 'd7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
do $$ declare first uuid; again uuid; begin
  first := public.commerce_record_supplier_verification('d7800000-0000-4000-8000-000000000001', 'document_review',
    'synthetic-evidence-ref-1', 'verified', 'Synthetic note', null, 'd7300000-0000-4000-8000-000000000001');
  again := public.commerce_record_supplier_verification('d7800000-0000-4000-8000-000000000001', 'document_review',
    'synthetic-evidence-ref-1', 'verified', 'Synthetic note', null, 'd7300000-0000-4000-8000-000000000001');
  if first <> again then raise exception 'verification replay created a duplicate'; end if;
  begin perform public.commerce_record_supplier_verification('d7800000-0000-4000-8000-000000000001', 'rumour',
    'synthetic-evidence-ref-x', 'verified', null, null, 'd7300000-0000-4000-8000-000000000009');
    raise exception 'unknown evidence type accepted'; exception when invalid_parameter_value then null; end;
  begin perform public.commerce_record_supplier_verification('d7800000-0000-4000-8000-000000000001', 'document_review',
    'synthetic-evidence-ref-x', 'verified', null, date '2000-01-01', 'd7300000-0000-4000-8000-000000000008');
    raise exception 'expired evidence accepted'; exception when invalid_parameter_value then null; end;
  perform public.commerce_record_supplier_verification('d7800000-0000-4000-8000-000000000002', 'trade_reference',
    'synthetic-evidence-ref-2', 'failed', null, null, 'd7300000-0000-4000-8000-000000000002');
end $$;

-- Purchase orders require an approved supplier with current verified evidence.
do $$ begin
  perform public.commerce_create_purchase_order('d7800000-0000-4000-8000-000000000002', current_setting('qs.test.loc')::uuid, 'NGN',
    '[{"variant_id":"d7200000-0000-4000-8000-000000000001","quantity":1,"unit_cost":500}]'::jsonb, null, null, 'd7400000-0000-4000-8000-000000000009');
  raise exception 'unverified supplier accepted';
exception when check_violation then null; end $$;
do $$ declare po uuid; again uuid; begin
  po := public.commerce_create_purchase_order('d7800000-0000-4000-8000-000000000001', current_setting('qs.test.loc')::uuid, 'NGN',
    '[{"variant_id":"d7200000-0000-4000-8000-000000000001","quantity":5,"unit_cost":700},{"variant_id":"d7200000-0000-4000-8000-000000000002","quantity":2,"unit_cost":900}]'::jsonb,
    'SYN-REF-1', null, 'd7400000-0000-4000-8000-000000000001');
  again := public.commerce_create_purchase_order('d7800000-0000-4000-8000-000000000001', current_setting('qs.test.loc')::uuid, 'NGN',
    '[{"variant_id":"d7200000-0000-4000-8000-000000000001","quantity":5,"unit_cost":700}]'::jsonb, null, null, 'd7400000-0000-4000-8000-000000000001');
  if po <> again then raise exception 'purchase order replay created a duplicate'; end if;
  perform set_config('qs.test.po', po::text, true);
  begin perform public.commerce_create_purchase_order('d7800000-0000-4000-8000-000000000001', current_setting('qs.test.loc')::uuid, 'NGN',
    '[{"variant_id":"d7200000-0000-4000-8000-000000000001","quantity":1,"unit_cost":1},{"variant_id":"d7200000-0000-4000-8000-000000000001","quantity":1,"unit_cost":1}]'::jsonb,
    null, null, 'd7400000-0000-4000-8000-000000000002');
    raise exception 'duplicate variant lines accepted'; exception when invalid_parameter_value then null; end;
  begin perform public.commerce_create_purchase_order('d7800000-0000-4000-8000-000000000001', current_setting('qs.test.loc')::uuid, 'NGN',
    '[{"variant_id":"d7200000-0000-4000-8000-000000000001","quantity":1.5,"unit_cost":1}]'::jsonb, null, null, 'd7400000-0000-4000-8000-000000000003');
    raise exception 'fractional quantity accepted'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
-- Lines are not readable by API roles; the server reads them, so fetch ids as owner.
select set_config('qs.test.line1', (select id::text from public.commerce_purchase_order_lines where variant_id = 'd7200000-0000-4000-8000-000000000001'), true);
select set_config('qs.test.line2', (select id::text from public.commerce_purchase_order_lines where variant_id = 'd7200000-0000-4000-8000-000000000002'), true);
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'd7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
do $$ declare po uuid := current_setting('qs.test.po')::uuid; r jsonb; begin
  begin perform public.commerce_receive_purchase_order(po, ('[{"line_id":"' || current_setting('qs.test.line1') || '","quantity":1}]')::jsonb,
    null, 'd7500000-0000-4000-8000-000000000009');
    raise exception 'draft purchase order received'; exception when invalid_parameter_value then null; end;
  begin perform public.commerce_transition_purchase_order(po, 'submitted', 'submitted', null);
    raise exception 'stale transition accepted'; exception when serialization_failure then null; end;
  perform public.commerce_transition_purchase_order(po, 'draft', 'submitted', null);
  r := public.commerce_receive_purchase_order(po, ('[{"line_id":"' || current_setting('qs.test.line1') || '","quantity":3}]')::jsonb,
    'Synthetic first delivery', 'd7500000-0000-4000-8000-000000000001');
  if r->>'po_status' <> 'partially_received' then raise exception 'partial receipt wrong: %', r; end if;
  r := public.commerce_receive_purchase_order(po, ('[{"line_id":"' || current_setting('qs.test.line1') || '","quantity":3}]')::jsonb,
    'Synthetic first delivery', 'd7500000-0000-4000-8000-000000000001');
  if not (r->>'replayed')::boolean then raise exception 'receipt replay not detected: %', r; end if;
  r := public.commerce_receive_purchase_order(po, ('[{"line_id":"' || current_setting('qs.test.line1') || '","quantity":3}]')::jsonb,
    'Synthetic over delivery', 'd7500000-0000-4000-8000-000000000002');
  if r->>'status' <> 'rejected_over_receipt' then raise exception 'over-receipt accepted: %', r; end if;
  r := public.commerce_receive_purchase_order(po, ('[{"line_id":"' || current_setting('qs.test.line1') || '","quantity":2},{"line_id":"' || current_setting('qs.test.line2') || '","quantity":2}]')::jsonb,
    'Synthetic final delivery', 'd7500000-0000-4000-8000-000000000003');
  if r->>'po_status' <> 'received' then raise exception 'final receipt wrong: %', r; end if;
  begin perform public.commerce_transition_purchase_order(po, 'received', 'cancelled', 'Synthetic cancellation');
    raise exception 'received purchase order cancelled'; exception when invalid_parameter_value then null; end;
  begin perform 1 from public.commerce_purchase_orders; raise exception 'operator read POs directly'; exception when insufficient_privilege then null; end;
end $$;
reset role;

do $$ declare loc uuid := current_setting('qs.test.loc')::uuid; begin
  if (select on_hand from public.commerce_inventory_levels where variant_id = 'd7200000-0000-4000-8000-000000000001' and location_id = loc) <> 5
     or (select on_hand from public.commerce_inventory_levels where variant_id = 'd7200000-0000-4000-8000-000000000002' and location_id = loc) <> 2
     or (select sum(quantity_delta) from public.commerce_inventory_movements where reason = 'purchase_receipt') <> 7
     or (select count(*) from public.commerce_inventory_movements where reason = 'purchase_receipt') <> 3 then
    raise exception 'receipts did not post exactly to the ledger';
  end if;
  if (select quantity_received from public.commerce_purchase_order_lines where id = current_setting('qs.test.line1')::uuid) <> 5 then
    raise exception 'line totals wrong';
  end if;
  if not exists(select 1 from public.commerce_operational_exceptions where kind = 'over_receipt_attempt' and status = 'open') then
    raise exception 'over-receipt exception missing';
  end if;
  if not exists(select 1 from public.commerce_operational_exceptions where kind = 'supplier_verification_failed'
      and reference_id = 'd7800000-0000-4000-8000-000000000002') then
    raise exception 'failed verification exception missing';
  end if;
  if (select count(*) from public.commerce_audit_events where action like 'purchase_order.%'
      and actor_user_id = 'd7000000-0000-4000-8000-000000000002') <> 5 then
    raise exception 'purchase order audit incomplete';
  end if;
end $$;

-- A newer failed verification makes the supplier non-orderable again.
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'd7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
do $$ declare po2 uuid; begin
  po2 := public.commerce_create_purchase_order('d7800000-0000-4000-8000-000000000001', current_setting('qs.test.loc')::uuid, 'NGN',
    '[{"variant_id":"d7200000-0000-4000-8000-000000000001","quantity":1,"unit_cost":700}]'::jsonb, null, null, 'd7400000-0000-4000-8000-000000000004');
  begin perform public.commerce_transition_purchase_order(po2, 'draft', 'cancelled', 'short');
    raise exception 'cancellation without reason accepted'; exception when invalid_parameter_value then null; end;
  perform public.commerce_transition_purchase_order(po2, 'draft', 'cancelled', 'Synthetic cancellation reason');
end $$;
select public.commerce_record_supplier_verification('d7800000-0000-4000-8000-000000000001', 'sample_inspection',
  'synthetic-evidence-ref-3', 'failed', null, null, 'd7300000-0000-4000-8000-000000000003');
do $$ begin
  perform public.commerce_create_purchase_order('d7800000-0000-4000-8000-000000000001', current_setting('qs.test.loc')::uuid, 'NGN',
    '[{"variant_id":"d7200000-0000-4000-8000-000000000001","quantity":1,"unit_cost":700}]'::jsonb, null, null, 'd7400000-0000-4000-8000-000000000005');
  raise exception 'supplier with newer failed evidence accepted';
exception when check_violation then null; end $$;
reset role;

set local role anon;
do $$ begin
  begin perform 1 from public.commerce_supplier_verifications; raise exception 'anon read evidence'; exception when insufficient_privilege then null; end;
  begin perform public.commerce_create_purchase_order(gen_random_uuid(), gen_random_uuid(), 'NGN', '[]'::jsonb, null, null, gen_random_uuid());
    raise exception 'anon created a purchase order'; exception when insufficient_privilege then null; end;
  begin perform public.commerce_receive_purchase_order(gen_random_uuid(), '[]'::jsonb, null, gen_random_uuid());
    raise exception 'anon received'; exception when insufficient_privilege then null; end;
end $$;
reset role;

rollback;
