-- Commerce operations, part 3: supplier verification evidence and purchase orders
-- whose receipts post inventory movements. Operator-only, audited, idempotent.
-- Supplier records themselves remain those created by commerce_record_supplier /
-- commerce_approve_supplier (20261206042000); nothing here approves a supplier.

create table public.commerce_supplier_verifications (
  id uuid primary key default gen_random_uuid(),
  request_key uuid not null unique,
  supplier_id uuid not null references public.commerce_suppliers(id) on delete restrict,
  evidence_type text not null check (evidence_type in ('business_registration','trade_reference','sample_inspection',
    'factory_audit','document_review','communication_record')),
  evidence_reference text not null check (char_length(btrim(evidence_reference)) between 3 and 500),
  result text not null check (result in ('verified','failed','inconclusive')),
  notes text check (notes is null or char_length(notes) <= 2000),
  valid_until date,
  recorded_by uuid references auth.users(id) on delete set null,
  -- clock_timestamp so records made in one transaction keep their order for
  -- the newest-evidence rule in commerce_supplier_orderable.
  created_at timestamptz not null default clock_timestamp()
);
create index commerce_supplier_verifications_supplier_idx on public.commerce_supplier_verifications(supplier_id, created_at desc);
comment on table public.commerce_supplier_verifications is
  'Internal supplier verification evidence. evidence_reference points to privately held evidence; never public.';

create table public.commerce_purchase_orders (
  id uuid primary key default gen_random_uuid(),
  po_number bigint generated always as identity unique,
  request_key uuid not null unique,
  supplier_id uuid not null references public.commerce_suppliers(id) on delete restrict,
  destination_location_id uuid not null references public.commerce_stock_locations(id) on delete restrict,
  currency text not null check (currency in ('NGN','USD','GBP','AED')),
  status text not null default 'draft' check (status in ('draft','submitted','partially_received','received','cancelled')),
  supplier_reference text check (supplier_reference is null or char_length(supplier_reference) between 1 and 160),
  expected_at date,
  created_by uuid references auth.users(id) on delete set null,
  submitted_by uuid references auth.users(id) on delete set null,
  submitted_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index commerce_purchase_orders_status_idx on public.commerce_purchase_orders(status, created_at desc);

create table public.commerce_purchase_order_lines (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.commerce_purchase_orders(id) on delete restrict,
  variant_id uuid not null references public.commerce_variants(id) on delete restrict,
  quantity_ordered integer not null check (quantity_ordered between 1 and 100000),
  quantity_received integer not null default 0 check (quantity_received >= 0),
  unit_cost_amount integer not null check (unit_cost_amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (purchase_order_id, variant_id),
  constraint commerce_purchase_order_lines_received_within_ordered check (quantity_received <= quantity_ordered)
);

create table public.commerce_purchase_order_receipts (
  id uuid primary key default gen_random_uuid(),
  request_key uuid not null unique,
  purchase_order_id uuid not null references public.commerce_purchase_orders(id) on delete restrict,
  received_by uuid references auth.users(id) on delete set null,
  note text check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default now()
);

create table public.commerce_purchase_order_receipt_lines (
  receipt_id uuid not null references public.commerce_purchase_order_receipts(id) on delete restrict,
  line_id uuid not null references public.commerce_purchase_order_lines(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  primary key (receipt_id, line_id)
);

do $$ declare t text; begin
  foreach t in array array['commerce_purchase_orders','commerce_purchase_order_lines'] loop
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function private.commerce_touch_updated_at()', t, t);
  end loop;
end $$;
create trigger commerce_supplier_verifications_append_only before update or delete on public.commerce_supplier_verifications
  for each row execute function private.commerce_inventory_block_ledger_rewrite();
create trigger commerce_purchase_order_receipts_append_only before update or delete on public.commerce_purchase_order_receipts
  for each row execute function private.commerce_inventory_block_ledger_rewrite();
create trigger commerce_purchase_order_receipt_lines_append_only before update or delete on public.commerce_purchase_order_receipt_lines
  for each row execute function private.commerce_inventory_block_ledger_rewrite();

alter table public.commerce_supplier_verifications enable row level security;
alter table public.commerce_purchase_orders enable row level security;
alter table public.commerce_purchase_order_lines enable row level security;
alter table public.commerce_purchase_order_receipts enable row level security;
alter table public.commerce_purchase_order_receipt_lines enable row level security;
revoke all on table public.commerce_supplier_verifications, public.commerce_purchase_orders,
  public.commerce_purchase_order_lines, public.commerce_purchase_order_receipts,
  public.commerce_purchase_order_receipt_lines from public, anon, authenticated, service_role;
grant select on table public.commerce_supplier_verifications, public.commerce_purchase_orders,
  public.commerce_purchase_order_lines, public.commerce_purchase_order_receipts,
  public.commerce_purchase_order_receipt_lines to service_role;

create or replace function public.commerce_record_supplier_verification(target_supplier uuid, target_evidence_type text,
  target_evidence_reference text, target_result text, target_notes text, target_valid_until date, target_request_key uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.commerce_require_operator(); prior public.commerce_supplier_verifications%rowtype; created uuid;
begin
  if target_supplier is null or target_request_key is null
     or target_evidence_type is null or target_evidence_type not in ('business_registration','trade_reference','sample_inspection','factory_audit','document_review','communication_record')
     or target_evidence_reference is null or char_length(btrim(target_evidence_reference)) not between 3 and 500
     or target_result is null or target_result not in ('verified','failed','inconclusive')
     or (target_notes is not null and char_length(target_notes) > 2000)
     or (target_valid_until is not null and target_valid_until < current_date) then
    raise exception using errcode = '22023', message = 'Invalid supplier verification evidence';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('commerce_supplier_verification:' || target_request_key::text, 0));
  select * into prior from public.commerce_supplier_verifications where request_key = target_request_key;
  if found then
    if prior.supplier_id <> target_supplier or prior.result <> target_result then
      raise exception using errcode = '22023', message = 'Request key was already used for different evidence';
    end if;
    return prior.id;
  end if;
  perform 1 from public.commerce_suppliers where id = target_supplier for share;
  if not found then raise exception using errcode = '22023', message = 'Supplier not found'; end if;
  insert into public.commerce_supplier_verifications(request_key, supplier_id, evidence_type, evidence_reference, result,
    notes, valid_until, recorded_by)
  values (target_request_key, target_supplier, target_evidence_type, btrim(target_evidence_reference), target_result,
    nullif(btrim(coalesce(target_notes, '')), ''), target_valid_until, actor)
  returning id into created;
  if target_result = 'failed' then
    perform private.commerce_raise_operational_exception('supplier_verification_failed', 'warning',
      'supplier_verification_failed:' || target_supplier, null, null, null, 'supplier', target_supplier::text,
      jsonb_build_object('verification_id', created, 'evidence_type', target_evidence_type,
        'supplier_status', (select status from public.commerce_suppliers where id = target_supplier)));
  end if;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'supplier.verification.recorded', 'supplier', target_supplier::text,
      jsonb_build_object('verification_id', created, 'evidence_type', target_evidence_type, 'result', target_result));
  return created;
end;
$$;

-- A supplier may receive purchase orders only when approved and backed by a
-- current verified evidence record with no failed record at or after it.
create or replace function private.commerce_supplier_orderable(target_supplier uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.commerce_suppliers s where s.id = target_supplier and s.status = 'approved')
     and exists(select 1 from public.commerce_supplier_verifications v where v.supplier_id = target_supplier
       and v.result = 'verified' and (v.valid_until is null or v.valid_until >= current_date))
     and not exists(select 1 from public.commerce_supplier_verifications v where v.supplier_id = target_supplier
       and v.result = 'failed' and v.created_at >= coalesce((select max(ok.created_at) from public.commerce_supplier_verifications ok
         where ok.supplier_id = target_supplier and ok.result = 'verified'), '-infinity'::timestamptz));
$$;

create or replace function public.commerce_create_purchase_order(target_supplier uuid, target_location uuid,
  target_currency text, target_lines jsonb, target_supplier_reference text, target_expected_at date, target_request_key uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.commerce_require_operator(); prior public.commerce_purchase_orders%rowtype; created uuid; line jsonb;
begin
  if target_supplier is null or target_location is null or target_request_key is null
     or target_currency is null or target_currency not in ('NGN','USD','GBP','AED')
     or target_lines is null or jsonb_typeof(target_lines) <> 'array' or jsonb_array_length(target_lines) not between 1 and 100
     or (target_supplier_reference is not null and char_length(btrim(target_supplier_reference)) not between 1 and 160) then
    raise exception using errcode = '22023', message = 'Supplier, location, currency, lines and request key are required';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('commerce_purchase_order:' || target_request_key::text, 0));
  select * into prior from public.commerce_purchase_orders where request_key = target_request_key;
  if found then
    if prior.supplier_id <> target_supplier or prior.destination_location_id <> target_location then
      raise exception using errcode = '22023', message = 'Request key was already used for a different purchase order';
    end if;
    return prior.id;
  end if;
  perform 1 from public.commerce_suppliers where id = target_supplier for share;
  if not private.commerce_supplier_orderable(target_supplier) then
    raise exception using errcode = '23514', message = 'Supplier must be approved with current verified evidence';
  end if;
  if not exists(select 1 from public.commerce_stock_locations where id = target_location and active) then
    raise exception using errcode = '22023', message = 'Active destination location required';
  end if;
  insert into public.commerce_purchase_orders(request_key, supplier_id, destination_location_id, currency,
    supplier_reference, expected_at, created_by)
  values (target_request_key, target_supplier, target_location, target_currency,
    nullif(btrim(coalesce(target_supplier_reference, '')), ''), target_expected_at, actor)
  returning id into created;
  for line in select value from jsonb_array_elements(target_lines) loop
    if jsonb_typeof(line) <> 'object' or jsonb_typeof(line->'variant_id') <> 'string'
       or jsonb_typeof(line->'quantity') <> 'number' or jsonb_typeof(line->'unit_cost') <> 'number'
       or (line->>'quantity') !~ '^[0-9]+$' or (line->>'unit_cost') !~ '^[0-9]+$'
       or (line->>'variant_id') !~ '^[0-9a-fA-F-]{36}$' then
      raise exception using errcode = '22023', message = 'Each line needs variant_id, integer quantity and integer unit_cost';
    end if;
    if not exists(select 1 from public.commerce_variants where id = (line->>'variant_id')::uuid and status <> 'archived') then
      raise exception using errcode = '22023', message = 'Purchase order variant not found';
    end if;
    insert into public.commerce_purchase_order_lines(purchase_order_id, variant_id, quantity_ordered, unit_cost_amount)
      values (created, (line->>'variant_id')::uuid, (line->>'quantity')::integer, (line->>'unit_cost')::integer);
  end loop;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'purchase_order.created', 'purchase_order', created::text,
      jsonb_build_object('supplier_id', target_supplier, 'location_id', target_location, 'lines', jsonb_array_length(target_lines)));
  return created;
exception when unique_violation then
  raise exception using errcode = '22023', message = 'A variant may appear only once per purchase order';
end;
$$;

create or replace function public.commerce_transition_purchase_order(target_po uuid, expected_status text, target_status text, note text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.commerce_require_operator(); po public.commerce_purchase_orders%rowtype;
begin
  select * into po from public.commerce_purchase_orders where id = target_po for update;
  if not found then raise exception using errcode = '22023', message = 'Purchase order not found'; end if;
  if expected_status is null or po.status <> expected_status then
    raise exception using errcode = '40001', message = 'Purchase order changed; reload before acting';
  end if;
  if target_status = 'submitted' and po.status = 'draft' then
    if not private.commerce_supplier_orderable(po.supplier_id) then
      raise exception using errcode = '23514', message = 'Supplier must be approved with current verified evidence';
    end if;
    update public.commerce_purchase_orders set status = 'submitted', submitted_by = actor, submitted_at = now() where id = target_po;
  elsif target_status = 'cancelled' and po.status in ('draft','submitted') then
    if note is null or char_length(btrim(note)) not between 10 and 2000 then
      raise exception using errcode = '22023', message = 'A cancellation reason is required';
    end if;
    update public.commerce_purchase_orders set status = 'cancelled', cancelled_at = now() where id = target_po;
  else
    raise exception using errcode = '22023', message = 'Purchase order transition not allowed';
  end if;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'purchase_order.' || target_status, 'purchase_order', target_po::text,
      jsonb_build_object('from', po.status, 'to', target_status, 'note', nullif(btrim(coalesce(note, '')), '')));
  return true;
end;
$$;

-- Receiving posts one purchase_receipt movement per line into the destination
-- location in the same transaction as the receipt, line totals and audit.
-- Over-receipt is refused and persisted as an exception; nothing is posted.
create or replace function public.commerce_receive_purchase_order(target_po uuid, target_receipts jsonb, note text, target_request_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.commerce_require_operator();
  po public.commerce_purchase_orders%rowtype;
  prior public.commerce_purchase_order_receipts%rowtype;
  receipt uuid := gen_random_uuid();
  entry jsonb;
  po_line public.commerce_purchase_order_lines%rowtype;
  qty integer;
  overages jsonb := '[]'::jsonb;
  new_status text;
begin
  if target_po is null or target_request_key is null or target_receipts is null or jsonb_typeof(target_receipts) <> 'array'
     or jsonb_array_length(target_receipts) not between 1 and 100 or (note is not null and char_length(note) > 2000) then
    raise exception using errcode = '22023', message = 'Purchase order, receipt lines and request key are required';
  end if;
  select * into po from public.commerce_purchase_orders where id = target_po for update;
  if not found then raise exception using errcode = '22023', message = 'Purchase order not found'; end if;
  select * into prior from public.commerce_purchase_order_receipts where request_key = target_request_key;
  if found then
    if prior.purchase_order_id <> target_po then
      raise exception using errcode = '22023', message = 'Request key was already used for a different receipt';
    end if;
    return jsonb_build_object('status', 'received', 'receipt_id', prior.id, 'replayed', true, 'po_status', po.status);
  end if;
  if po.status not in ('submitted','partially_received') then
    raise exception using errcode = '22023', message = 'Only submitted purchase orders can be received';
  end if;
  if not exists(select 1 from public.commerce_stock_locations where id = po.destination_location_id and active) then
    raise exception using errcode = '23514', message = 'Destination location is inactive';
  end if;
  -- Validate everything before writing anything.
  for entry in select value from jsonb_array_elements(target_receipts) loop
    if jsonb_typeof(entry) <> 'object' or (entry->>'line_id') !~ '^[0-9a-fA-F-]{36}$'
       or jsonb_typeof(entry->'quantity') <> 'number' or (entry->>'quantity') !~ '^[0-9]+$' or (entry->>'quantity')::integer < 1 then
      raise exception using errcode = '22023', message = 'Each receipt line needs line_id and a positive integer quantity';
    end if;
    select * into po_line from public.commerce_purchase_order_lines where id = (entry->>'line_id')::uuid and purchase_order_id = target_po;
    if not found then raise exception using errcode = '22023', message = 'Receipt line does not belong to the purchase order'; end if;
    if po_line.quantity_received + (entry->>'quantity')::integer > po_line.quantity_ordered then
      overages := overages || jsonb_build_object('line_id', po_line.id, 'variant_id', po_line.variant_id, 'ordered', po_line.quantity_ordered,
        'already_received', po_line.quantity_received, 'attempted', (entry->>'quantity')::integer);
    end if;
  end loop;
  if (select count(distinct value->>'line_id') from jsonb_array_elements(target_receipts)) <> jsonb_array_length(target_receipts) then
    raise exception using errcode = '22023', message = 'A purchase order line may appear only once per receipt';
  end if;
  if jsonb_array_length(overages) > 0 then
    perform private.commerce_raise_operational_exception('over_receipt_attempt', 'warning',
      'over_receipt_attempt:' || target_po, null, po.destination_location_id, null, 'purchase_order', target_po::text,
      jsonb_build_object('lines', overages));
    insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
      values (actor, 'purchase_order.receipt_refused', 'purchase_order', target_po::text, jsonb_build_object('lines', overages));
    return jsonb_build_object('status', 'rejected_over_receipt', 'lines', overages);
  end if;
  insert into public.commerce_purchase_order_receipts(id, request_key, purchase_order_id, received_by, note)
    values (receipt, target_request_key, target_po, actor, nullif(btrim(coalesce(note, '')), ''));
  perform private.commerce_lock_inventory_levels(array(
    select l.variant_id from public.commerce_purchase_order_lines l
    where l.id in (select (value->>'line_id')::uuid from jsonb_array_elements(target_receipts))));
  for po_line in
    select * from public.commerce_purchase_order_lines
    where id in (select (value->>'line_id')::uuid from jsonb_array_elements(target_receipts))
    order by variant_id for update
  loop
    select (value->>'quantity')::integer into qty from jsonb_array_elements(target_receipts) where value->>'line_id' = po_line.id::text;
    insert into public.commerce_purchase_order_receipt_lines(receipt_id, line_id, quantity) values (receipt, po_line.id, qty);
    update public.commerce_purchase_order_lines set quantity_received = quantity_received + qty where id = po_line.id;
    insert into public.commerce_inventory_movements(variant_id, location_id, quantity_delta, reason, reference_type,
      reference_id, actor_user_id, note, resulting_on_hand)
    values (po_line.variant_id, po.destination_location_id, qty, 'purchase_receipt', 'purchase_order_receipt', receipt, actor,
      'PO ' || po.po_number, 0);
  end loop;
  new_status := case when exists(select 1 from public.commerce_purchase_order_lines
    where purchase_order_id = target_po and quantity_received < quantity_ordered) then 'partially_received' else 'received' end;
  update public.commerce_purchase_orders set status = new_status where id = target_po;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'purchase_order.received', 'purchase_order', target_po::text,
      jsonb_build_object('receipt_id', receipt, 'lines', jsonb_array_length(target_receipts), 'status', new_status));
  return jsonb_build_object('status', 'received', 'receipt_id', receipt, 'replayed', false, 'po_status', new_status);
end;
$$;

revoke all on function private.commerce_supplier_orderable(uuid) from public, anon, authenticated, service_role;
revoke all on function public.commerce_record_supplier_verification(uuid,text,text,text,text,date,uuid) from public, anon, authenticated, service_role;
revoke all on function public.commerce_create_purchase_order(uuid,uuid,text,jsonb,text,date,uuid) from public, anon, authenticated, service_role;
revoke all on function public.commerce_transition_purchase_order(uuid,text,text,text) from public, anon, authenticated, service_role;
revoke all on function public.commerce_receive_purchase_order(uuid,jsonb,text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.commerce_record_supplier_verification(uuid,text,text,text,text,date,uuid) to authenticated;
grant execute on function public.commerce_create_purchase_order(uuid,uuid,text,jsonb,text,date,uuid) to authenticated;
grant execute on function public.commerce_transition_purchase_order(uuid,text,text,text) to authenticated;
grant execute on function public.commerce_receive_purchase_order(uuid,jsonb,text,uuid) to authenticated;
