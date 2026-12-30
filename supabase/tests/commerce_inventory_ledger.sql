-- Inventory ledger, stock counts, location configuration and exception triage.
-- Synthetic fixtures only; everything is rolled back. Real roles throughout:
-- anon, authenticated (customer, operator, admin) and service_role.
begin;

insert into auth.users(id, email) values
  ('a7000000-0000-4000-8000-000000000001', 'admin@example.invalid'),
  ('a7000000-0000-4000-8000-000000000002', 'operator@example.invalid'),
  ('a7000000-0000-4000-8000-000000000003', 'customer@example.invalid');
insert into public.platform_admins(user_id, role, active) values
  ('a7000000-0000-4000-8000-000000000001', 'admin', true),
  ('a7000000-0000-4000-8000-000000000002', 'operator', true);
insert into public.commerce_products(id, slug, name, collection) values
  ('a7100000-0000-4000-8000-000000000001', 'qs-synthetic-ledger-fixture', 'Synthetic ledger fixture', 'travel');
insert into public.commerce_variants(id, product_id, sku, status, price_amount, currency) values
  ('a7200000-0000-4000-8000-000000000001', 'a7100000-0000-4000-8000-000000000001', 'QS-SYN-LEDGER-1', 'active', 1000, 'NGN');

-- Location configuration is administrator-only.
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'a7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
do $$ begin
  perform public.commerce_create_stock_location('syn-main', 'Synthetic main', 'warehouse', 'NG', 10, true);
  raise exception 'operator created a location';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claims', json_build_object('sub', 'a7000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
do $$ declare main uuid; ret uuid; begin
  main := public.commerce_create_stock_location('syn-main', 'Synthetic main', 'warehouse', 'NG', 10, true);
  ret := public.commerce_create_stock_location('syn-returns', 'Synthetic returns', 'returns', 'NG', 900, true);
  perform set_config('qs.test.main', main::text, true);
  perform set_config('qs.test.returns', ret::text, true);
  begin
    perform public.commerce_create_stock_location('Bad Code', 'x', 'warehouse', null, 10, true);
    raise exception 'invalid code accepted';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$ begin
  if (select sellable from public.commerce_stock_locations where code = 'syn-returns') then
    raise exception 'returns location must never be sellable';
  end if;
  if not exists(select 1 from public.commerce_audit_events where action = 'inventory.location.created'
      and actor_user_id = 'a7000000-0000-4000-8000-000000000001') then
    raise exception 'location creation not audited';
  end if;
end $$;

-- Counts: operator writes count, movement, exception and audit in one call.
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'a7000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
do $$ begin
  perform public.commerce_record_inventory_count('a7200000-0000-4000-8000-000000000001', current_setting('qs.test.main')::uuid,
    5, 'Synthetic count', 'a7300000-0000-4000-8000-000000000001');
  raise exception 'customer recorded a stock count';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claims', json_build_object('sub', 'a7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
do $$ declare v uuid := 'a7200000-0000-4000-8000-000000000001'; loc uuid := current_setting('qs.test.main')::uuid; r jsonb; begin
  r := public.commerce_record_inventory_count(v, loc, 5, 'Synthetic opening count', 'a7300000-0000-4000-8000-000000000001');
  if r->>'outcome' <> 'applied' or (r->>'quantity_delta')::int <> 5 then raise exception 'first count wrong: %', r; end if;
  r := public.commerce_record_inventory_count(v, loc, 5, 'Synthetic opening count', 'a7300000-0000-4000-8000-000000000001');
  if not (r->>'replayed')::boolean then raise exception 'replay not detected: %', r; end if;
  begin
    perform public.commerce_record_inventory_count(v, loc, 9, 'Synthetic opening count', 'a7300000-0000-4000-8000-000000000001');
    raise exception 'request key reused for a different count';
  exception when invalid_parameter_value then null; end;
  r := public.commerce_record_inventory_count(v, loc, 3, 'Synthetic recount', 'a7300000-0000-4000-8000-000000000002');
  if (r->>'quantity_delta')::int <> -2 then raise exception 'recount delta wrong: %', r; end if;
  r := public.commerce_record_inventory_count(v, loc, 3, 'Synthetic recount', 'a7300000-0000-4000-8000-000000000003');
  if r->>'outcome' <> 'unchanged' then raise exception 'unchanged count wrong: %', r; end if;
  begin
    perform public.commerce_record_inventory_count(v, loc, -1, 'Synthetic negative', 'a7300000-0000-4000-8000-000000000004');
    raise exception 'negative count accepted';
  exception when invalid_parameter_value then null; end;
  -- Direct table writes are refused for operators: commands are the only path.
  begin
    update public.commerce_inventory_levels set on_hand = 100;
    raise exception 'operator updated a level directly';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.commerce_inventory_movements(variant_id, location_id, quantity_delta, reason, reference_type, reference_id, resulting_on_hand)
      values (v, loc, 10, 'count_adjustment', 'inventory_count', gen_random_uuid(), 0);
    raise exception 'operator inserted a movement directly';
  exception when insufficient_privilege then null; end;
  begin
    update public.commerce_inventory set on_hand = 100 where variant_id = v;
    raise exception 'operator updated the legacy projection directly';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- on_hand is always the sum of movements; the projection follows sellable stock.
do $$ declare v uuid := 'a7200000-0000-4000-8000-000000000001'; loc uuid := current_setting('qs.test.main')::uuid; begin
  if (select on_hand from public.commerce_inventory_levels where variant_id = v and location_id = loc) <> 3
     or (select sum(quantity_delta) from public.commerce_inventory_movements where variant_id = v and location_id = loc) <> 3
     or (select count(*) from public.commerce_inventory_movements where variant_id = v) <> 2 then
    raise exception 'ledger and level disagree';
  end if;
  if (select available from public.commerce_inventory where variant_id = v) <> 3 then
    raise exception 'legacy availability projection not maintained';
  end if;
  if (select count(*) from public.commerce_inventory_counts where variant_id = v) <> 3 then
    raise exception 'count records missing';
  end if;
  if not exists(select 1 from public.commerce_operational_exceptions where kind = 'count_discrepancy' and variant_id = v
      and status = 'open' and occurrences = 2) then
    raise exception 'count discrepancy not persisted and deduplicated';
  end if;
  if (select count(*) from public.commerce_audit_events where action = 'inventory.count.recorded'
      and metadata->>'variant_id' = v::text) <> 3 then
    raise exception 'count audit missing';
  end if;
end $$;

-- Even the table owner cannot rewrite the ledger or bypass it.
do $$ declare v uuid := 'a7200000-0000-4000-8000-000000000001'; begin
  begin
    update public.commerce_inventory_movements set quantity_delta = 50 where variant_id = v;
    raise exception 'ledger rewrite allowed';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.commerce_inventory_movements where variant_id = v;
    raise exception 'ledger delete allowed';
  exception when insufficient_privilege then null; end;
  begin
    update public.commerce_inventory_levels set on_hand = on_hand + 1 where variant_id = v;
    raise exception 'level updated outside the ledger';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.commerce_inventory_movements(variant_id, location_id, quantity_delta, reason, reference_type, reference_id, resulting_on_hand)
      values (v, current_setting('qs.test.main')::uuid, -4, 'count_adjustment', 'inventory_count', gen_random_uuid(), 0);
    raise exception 'negative on-hand allowed';
  exception when check_violation then null; end;
end $$;

-- A count below reserved stock is refused, persisted as a critical exception, audited.
insert into public.commerce_orders(id, email, subtotal_amount, total_amount, currency, status)
  values ('a7400000-0000-4000-8000-000000000001', 'synthetic-buyer@example.invalid', 2000, 2000, 'NGN', 'pending_payment');
insert into public.commerce_order_items(id, order_id, variant_id, sku, product_name, quantity, unit_price_amount, line_total_amount, currency)
  values ('a7500000-0000-4000-8000-000000000001', 'a7400000-0000-4000-8000-000000000001', 'a7200000-0000-4000-8000-000000000001',
    'QS-SYN-LEDGER-1', 'Synthetic ledger fixture', 2, 1000, 2000, 'NGN');
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
do $$ declare r jsonb; begin
  r := public.commerce_reserve_order_inventory('a7400000-0000-4000-8000-000000000001', 30);
  if r->>'status' <> 'reserved' then raise exception 'fixture reservation failed: %', r; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'a7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
do $$ declare r jsonb; begin
  r := public.commerce_record_inventory_count('a7200000-0000-4000-8000-000000000001', current_setting('qs.test.main')::uuid,
    1, 'Synthetic short count', 'a7300000-0000-4000-8000-000000000005');
  if r->>'outcome' <> 'rejected_below_reserved' then raise exception 'count below reserved not refused: %', r; end if;
end $$;
reset role;
do $$ declare v uuid := 'a7200000-0000-4000-8000-000000000001'; begin
  if (select on_hand from public.commerce_inventory_levels where variant_id = v) <> 3
     or (select reserved from public.commerce_inventory_levels where variant_id = v) <> 2 then
    raise exception 'refused count changed stock';
  end if;
  if not exists(select 1 from public.commerce_operational_exceptions where kind = 'negative_stock_attempt'
      and severity = 'critical' and variant_id = v and (details->>'shortfall')::int = 1) then
    raise exception 'negative stock attempt not persisted';
  end if;
end $$;

-- Mismatch detector: simulate drift through the guarded path the ledger itself
-- uses, then confirm the detector persists it. Operators and the service role may run it.
do $$ begin
  perform set_config('quincestone.inventory_write', 'movement', true);
  update public.commerce_inventory_levels set on_hand = on_hand + 7 where variant_id = 'a7200000-0000-4000-8000-000000000001';
  perform set_config('quincestone.inventory_write', '', true);
end $$;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'a7000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
do $$ begin
  perform public.commerce_detect_inventory_mismatches();
  raise exception 'customer ran reconciliation';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claims', json_build_object('sub', 'a7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
do $$ declare n int; begin
  n := public.commerce_detect_inventory_mismatches();
  if n <> 1 then raise exception 'expected one mismatch, found %', n; end if;
end $$;
reset role;
do $$ begin
  if not exists(select 1 from public.commerce_operational_exceptions where kind = 'inventory_ledger_mismatch'
      and (details->>'on_hand')::int = 10 and (details->>'ledger_total')::int = 3) then
    raise exception 'ledger mismatch not persisted';
  end if;
end $$;

-- Triage: operator only, optimistic status, reason required to close.
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'a7000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
do $$ begin
  perform 1 from public.commerce_operational_exceptions;
  raise exception 'customer could read exceptions';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform public.commerce_triage_operational_exception(gen_random_uuid(), 'open', 'acknowledged', null);
  raise exception 'customer triaged';
exception when insufficient_privilege then null; end $$;
reset role;
select set_config('qs.test.exception', (select id::text from public.commerce_operational_exceptions where kind = 'inventory_ledger_mismatch'), true);
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'a7000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
do $$ declare e uuid := current_setting('qs.test.exception')::uuid; begin
  begin perform public.commerce_triage_operational_exception(e, 'acknowledged', 'resolved', 'Synthetic resolution note');
    raise exception 'stale triage accepted'; exception when serialization_failure then null; end;
  begin perform public.commerce_triage_operational_exception(e, 'open', 'resolved', 'short');
    raise exception 'resolution without reason accepted'; exception when invalid_parameter_value then null; end;
  perform public.commerce_triage_operational_exception(e, 'open', 'acknowledged', null);
  perform public.commerce_triage_operational_exception(e, 'acknowledged', 'resolved', 'Synthetic resolution note');
  begin perform public.commerce_triage_operational_exception(e, 'resolved', 'open', 'Synthetic reopen attempt');
    raise exception 'reopen accepted'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$ begin
  if not exists(select 1 from public.commerce_operational_exceptions where id = current_setting('qs.test.exception')::uuid
      and status = 'resolved' and triaged_by = 'a7000000-0000-4000-8000-000000000002') then
    raise exception 'triage not saved';
  end if;
  if (select count(*) from public.commerce_audit_events where action = 'operations.exception.triaged') <> 2 then
    raise exception 'triage not audited';
  end if;
end $$;

-- anon: no table, no function.
set local role anon;
do $$ begin
  begin perform 1 from public.commerce_inventory_levels; raise exception 'anon read levels'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.commerce_inventory_movements; raise exception 'anon read ledger'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.commerce_operational_exceptions; raise exception 'anon read exceptions'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.commerce_stock_locations; raise exception 'anon read locations'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.commerce_inventory; raise exception 'anon read inventory'; exception when insufficient_privilege then null; end;
  begin perform public.commerce_record_inventory_count(gen_random_uuid(), gen_random_uuid(), 1, 'Synthetic', gen_random_uuid());
    raise exception 'anon counted'; exception when insufficient_privilege then null; end;
  begin perform public.commerce_detect_inventory_mismatches(); raise exception 'anon reconciled'; exception when insufficient_privilege then null; end;
end $$;
reset role;

do $$ begin
  if has_function_privilege('anon', 'public.commerce_record_inventory_count(uuid,uuid,integer,text,uuid)', 'EXECUTE')
     or has_function_privilege('service_role', 'public.commerce_record_inventory_count(uuid,uuid,integer,text,uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'private.commerce_raise_operational_exception(text,text,text,uuid,uuid,uuid,text,text,jsonb)', 'EXECUTE')
     or has_table_privilege('service_role', 'public.commerce_inventory_movements', 'INSERT')
     or has_table_privilege('authenticated', 'public.commerce_inventory_levels', 'SELECT') then
    raise exception 'unexpected privilege';
  end if;
end $$;

rollback;
