-- Commerce operations, part 2: checkout reservations with expiry, release on
-- cancellation, conversion on payment capture, and ledger reconciliation.
--
-- Lock order used by every command here (prevents deadlocks):
--   commerce_orders row  ->  commerce_inventory_levels rows sorted by (variant_id, location_id)
--   ->  commerce_inventory_reservations rows.
-- No command takes an order lock after a level lock.
--
-- Payment boundary: this file does not touch payment, refund or webhook code.
-- The payment workstream calls public.commerce_payment_captured and
-- public.commerce_refund_recorded (service role), or the private functions from
-- its own transactional SQL, after it has reconciled the provider result.

create table public.commerce_inventory_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.commerce_orders(id) on delete restrict,
  order_item_id uuid not null references public.commerce_order_items(id) on delete restrict,
  variant_id uuid not null references public.commerce_variants(id) on delete restrict,
  location_id uuid not null references public.commerce_stock_locations(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  status text not null default 'active' check (status in ('active','converted','released','fulfilled')),
  expires_at timestamptz,
  release_reason text check (release_reason in ('expired','cancelled','payment_failed','checkout_abandoned','refunded')),
  created_at timestamptz not null default now(),
  converted_at timestamptz,
  released_at timestamptz,
  fulfilled_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint commerce_inventory_reservations_active_expiry check (status <> 'active' or expires_at is not null),
  constraint commerce_inventory_reservations_release_reason check ((status = 'released') = (release_reason is not null))
);
create index commerce_inventory_reservations_order_idx on public.commerce_inventory_reservations(order_id);
create index commerce_inventory_reservations_expiry_idx on public.commerce_inventory_reservations(expires_at) where status = 'active';
create index commerce_inventory_reservations_level_idx on public.commerce_inventory_reservations(variant_id, location_id)
  where status in ('active','converted');
create trigger commerce_inventory_reservations_updated_at before update on public.commerce_inventory_reservations
  for each row execute function private.commerce_touch_updated_at();
comment on table public.commerce_inventory_reservations is
  'Stock held for an order. active: checkout hold with expiry; converted: payment captured; fulfilled: shipped; released: returned to availability.';

alter table public.commerce_inventory_reservations enable row level security;
revoke all on table public.commerce_inventory_reservations from public, anon, authenticated, service_role;
grant select on table public.commerce_inventory_reservations to service_role;

-- The only writer of commerce_inventory_levels.reserved. Callers hold the level lock.
create or replace function private.commerce_inventory_set_reserved(target_variant uuid, target_location uuid, target_delta integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('quincestone.inventory_write', 'reservation', true);
  update public.commerce_inventory_levels set reserved = reserved + target_delta
    where variant_id = target_variant and location_id = target_location;
  if not found then raise exception using errcode = '23514', message = 'Inventory level missing for reservation'; end if;
  perform set_config('quincestone.inventory_write', '', true);
end;
$$;

create or replace function private.commerce_lock_inventory_levels(target_variants uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.commerce_inventory_levels
  where variant_id = any(coalesce(target_variants, '{}'::uuid[]))
  order by variant_id, location_id
  for update;
end;
$$;

-- Release reservations that are still in an allowed state. Expiry re-checks the
-- deadline under lock so a concurrent conversion is never undone.
create or replace function private.commerce_release_reservation_rows(target_ids uuid[], target_statuses text[], target_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare r record; released integer := 0; released_orders uuid[] := '{}'; o uuid;
begin
  for r in
    select * from public.commerce_inventory_reservations
    where id = any(coalesce(target_ids, '{}'::uuid[])) and status = any(target_statuses)
      and (target_reason <> 'expired' or (status = 'active' and expires_at <= now()))
    order by variant_id, location_id, id
    for update
  loop
    perform private.commerce_inventory_set_reserved(r.variant_id, r.location_id, -r.quantity);
    update public.commerce_inventory_reservations
      set status = 'released', release_reason = target_reason, released_at = now()
      where id = r.id;
    released := released + 1;
    if not r.order_id = any(released_orders) then released_orders := released_orders || r.order_id; end if;
  end loop;
  if target_reason = 'expired' then
    foreach o in array released_orders loop
      perform private.commerce_raise_operational_exception('reservation_expired', 'info', 'reservation_expired:' || o,
        null, null, o, 'order', o::text,
        jsonb_build_object('released_units', (select coalesce(sum(quantity), 0) from public.commerce_inventory_reservations
          where order_id = o and status = 'released' and release_reason = 'expired')));
    end loop;
  end if;
  return released;
end;
$$;

-- Allocate free stock for one order item from active, sellable locations in
-- priority order. Returns the quantity that could not be allocated.
create or replace function private.commerce_allocate_order_item(target_order uuid, target_item uuid, target_variant uuid,
  target_quantity integer, target_status text, target_expires timestamptz)
returns integer language plpgsql security definer set search_path = '' as $$
declare lvl record; need integer := target_quantity; take integer;
begin
  for lvl in
    select l.location_id, l.on_hand - l.reserved as free
    from public.commerce_inventory_levels l
    join public.commerce_stock_locations s on s.id = l.location_id
    where l.variant_id = target_variant and s.active and s.sellable and l.on_hand > l.reserved
    order by s.allocation_priority, l.location_id
  loop
    exit when need <= 0;
    take := least(need, lvl.free);
    insert into public.commerce_inventory_reservations(order_id, order_item_id, variant_id, location_id, quantity,
      status, expires_at, converted_at)
    values (target_order, target_item, target_variant, lvl.location_id, take, target_status,
      case when target_status = 'active' then target_expires end,
      case when target_status = 'converted' then now() end);
    perform private.commerce_inventory_set_reserved(target_variant, lvl.location_id, take);
    need := need - take;
  end loop;
  return greatest(need, 0);
end;
$$;

-- Atomic checkout reservation for every stock-tracked line of a pending order.
-- All lines are reserved or none are: a shortfall rolls back this call's holds
-- and returns status 'insufficient'. Repeating the call for the same order only
-- tops up what is missing and extends the hold.
create or replace function public.commerce_reserve_order_inventory(target_order uuid, hold_minutes integer default 30)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  ord public.commerce_orders%rowtype;
  tracked uuid[];
  expired uuid[];
  item record;
  missing integer;
  hold_until timestamptz;
  shortfall jsonb := '[]'::jsonb;
begin
  if target_order is null or hold_minutes is null or hold_minutes not between 5 and 120 then
    raise exception using errcode = '22023', message = 'Order and a hold between 5 and 120 minutes are required';
  end if;
  select * into ord from public.commerce_orders where id = target_order for update;
  if not found then raise exception using errcode = '22023', message = 'Order not found'; end if;
  if ord.status <> 'pending_payment' then
    raise exception using errcode = '22023', message = 'Only orders awaiting payment can reserve stock';
  end if;
  if exists(select 1 from public.commerce_order_items where order_id = target_order and variant_id is null) then
    raise exception using errcode = '22023', message = 'Order line has no variant';
  end if;
  select coalesce(array_agg(distinct i.variant_id order by i.variant_id), '{}'::uuid[]) into tracked
  from public.commerce_order_items i join public.commerce_variants v on v.id = i.variant_id
  where i.order_id = target_order and v.inventory_policy <> 'supplier';
  if cardinality(tracked) = 0 then
    return jsonb_build_object('status', 'not_required');
  end if;
  perform private.commerce_lock_inventory_levels(tracked);

  -- Expired holds on these variants are released before availability is read.
  select array_agg(id order by id) into expired from public.commerce_inventory_reservations
    where variant_id = any(tracked) and status = 'active' and expires_at <= now();
  if expired is not null then
    perform private.commerce_release_reservation_rows(expired, array['active'], 'expired');
  end if;

  hold_until := now() + make_interval(mins => hold_minutes);
  begin
    update public.commerce_inventory_reservations set expires_at = greatest(expires_at, hold_until)
      where order_id = target_order and status = 'active';
    for item in
      select i.id, i.variant_id,
        i.quantity - coalesce((select sum(r.quantity) from public.commerce_inventory_reservations r
          where r.order_item_id = i.id and r.status in ('active','converted')), 0)::integer as needed
      from public.commerce_order_items i join public.commerce_variants v on v.id = i.variant_id
      where i.order_id = target_order and v.inventory_policy <> 'supplier'
      order by i.variant_id
    loop
      continue when item.needed <= 0;
      missing := private.commerce_allocate_order_item(target_order, item.id, item.variant_id, item.needed, 'active', hold_until);
      if missing > 0 then
        shortfall := shortfall || jsonb_build_object('variant_id', item.variant_id, 'requested', item.needed, 'missing', missing);
      end if;
    end loop;
    if jsonb_array_length(shortfall) > 0 then
      raise exception using errcode = 'P0001', message = 'qs_insufficient_stock';
    end if;
  exception when raise_exception then
    if sqlerrm <> 'qs_insufficient_stock' then raise; end if;
    return jsonb_build_object('status', 'insufficient', 'shortfall', shortfall);
  end;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (null, 'inventory.reserved', 'order', target_order::text,
      jsonb_build_object('expires_at', hold_until, 'actor', 'service'));
  return jsonb_build_object('status', 'reserved', 'expires_at', hold_until);
end;
$$;

-- Cancellation, payment failure or abandoned checkout. Captured (converted)
-- holds are released only once the order itself is cancelled or refunded.
create or replace function public.commerce_release_order_reservations(target_order uuid, target_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.commerce_require_operator_or_service(); ord public.commerce_orders%rowtype; ids uuid[]; n integer;
begin
  if target_reason is null or target_reason not in ('cancelled','payment_failed','checkout_abandoned') then
    raise exception using errcode = '22023', message = 'Unsupported release reason';
  end if;
  select * into ord from public.commerce_orders where id = target_order for update;
  if not found then raise exception using errcode = '22023', message = 'Order not found'; end if;
  select array_agg(id order by id) into ids from public.commerce_inventory_reservations
    where order_id = target_order and (status = 'active' or (status = 'converted' and ord.status in ('cancelled','refunded')));
  if ids is null then return 0; end if;
  perform private.commerce_lock_inventory_levels(array(select distinct variant_id from public.commerce_inventory_reservations where id = any(ids)));
  n := private.commerce_release_reservation_rows(ids,
    case when ord.status in ('cancelled','refunded') then array['active','converted'] else array['active'] end, target_reason);
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'inventory.reservations.released', 'order', target_order::text,
      jsonb_build_object('reason', target_reason, 'released', n, 'actor', case when actor is null then 'service' else 'operator' end));
  return n;
end;
$$;

-- Scheduled sweeper (trusted server job or operator). Scheduling itself is not
-- configured by this migration.
create or replace function public.commerce_expire_inventory_reservations(max_rows integer default 500)
returns integer language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.commerce_require_operator_or_service(); ids uuid[]; n integer;
begin
  if max_rows is null or max_rows not between 1 and 5000 then
    raise exception using errcode = '22023', message = 'max_rows must be between 1 and 5000';
  end if;
  select array_agg(id) into ids from (
    select id from public.commerce_inventory_reservations
    where status = 'active' and expires_at <= now() order by expires_at, id limit max_rows) due;
  if ids is null then return 0; end if;
  perform private.commerce_lock_inventory_levels(array(select distinct variant_id from public.commerce_inventory_reservations where id = any(ids)));
  n := private.commerce_release_reservation_rows(ids, array['active'], 'expired');
  if n > 0 then
    insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
      values (actor, 'inventory.reservations.expired', 'inventory', null,
        jsonb_build_object('released', n, 'actor', case when actor is null then 'service' else 'operator' end));
  end if;
  return n;
end;
$$;

-- Payment captured hook. Never raises for stock reasons: the payment is already
-- real, so any shortfall becomes a critical exception for a human to resolve.
create or replace function private.commerce_on_payment_captured(target_order uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  ord public.commerce_orders%rowtype;
  tracked uuid[];
  item record;
  missing integer;
  shortfall jsonb := '[]'::jsonb;
  converted integer;
begin
  select * into ord from public.commerce_orders where id = target_order for update;
  if not found then return jsonb_build_object('status', 'order_not_found'); end if;
  if ord.status in ('cancelled','refunded') then
    perform private.commerce_raise_operational_exception('capture_without_reservation', 'critical',
      'capture_without_reservation:' || target_order, null, null, target_order, 'order', target_order::text,
      jsonb_build_object('reason', 'order_not_open', 'order_status', ord.status));
    return jsonb_build_object('status', 'order_not_open', 'order_status', ord.status);
  end if;
  select coalesce(array_agg(distinct i.variant_id order by i.variant_id), '{}'::uuid[]) into tracked
  from public.commerce_order_items i join public.commerce_variants v on v.id = i.variant_id
  where i.order_id = target_order and v.inventory_policy <> 'supplier';
  if cardinality(tracked) > 0 then
    perform private.commerce_lock_inventory_levels(tracked);
    update public.commerce_inventory_reservations set status = 'converted', converted_at = now()
      where order_id = target_order and status = 'active';
    get diagnostics converted = row_count;
    for item in
      select i.id, i.variant_id,
        i.quantity - coalesce((select sum(r.quantity) from public.commerce_inventory_reservations r
          where r.order_item_id = i.id and r.status in ('converted','fulfilled')), 0)::integer as needed
      from public.commerce_order_items i join public.commerce_variants v on v.id = i.variant_id
      where i.order_id = target_order and v.inventory_policy <> 'supplier'
      order by i.variant_id
    loop
      continue when item.needed <= 0;
      missing := private.commerce_allocate_order_item(target_order, item.id, item.variant_id, item.needed, 'converted', null);
      if missing > 0 then
        shortfall := shortfall || jsonb_build_object('variant_id', item.variant_id, 'requested', item.needed, 'missing', missing);
      end if;
    end loop;
    if jsonb_array_length(shortfall) > 0 then
      perform private.commerce_raise_operational_exception('capture_without_reservation', 'critical',
        'capture_without_reservation:' || target_order, null, null, target_order, 'order', target_order::text,
        jsonb_build_object('reason', 'insufficient_stock_after_capture', 'shortfall', shortfall));
    end if;
  end if;
  insert into public.commerce_fulfillments(order_id, source, status)
    values (target_order, case when cardinality(tracked) > 0 then 'quincestone' else 'supplier' end, 'required')
    on conflict (order_id) do nothing;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (null, 'inventory.reservations.converted', 'order', target_order::text,
      jsonb_build_object('converted', coalesce(converted, 0), 'shortfall', shortfall, 'actor', 'service'));
  return jsonb_build_object('status', case when jsonb_array_length(shortfall) > 0 then 'converted_with_shortfall' else 'converted' end,
    'shortfall', shortfall);
end;
$$;

-- Refund recorded hook. Releases held stock when a not-yet-shipped order is fully
-- refunded or cancelled; otherwise records what a human must decide.
create or replace function private.commerce_on_refund_recorded(target_order uuid, target_refund uuid, target_return uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  ord public.commerce_orders%rowtype;
  ful public.commerce_fulfillments%rowtype;
  ret public.commerce_returns%rowtype;
  ids uuid[];
  released integer := 0;
  outcome text;
begin
  select * into ord from public.commerce_orders where id = target_order for update;
  if not found then return jsonb_build_object('status', 'order_not_found'); end if;
  if target_refund is null or not exists(select 1 from public.commerce_refunds where id = target_refund and order_id = target_order) then
    raise exception using errcode = '22023', message = 'Refund does not belong to the order';
  end if;
  if target_return is not null then
    select * into ret from public.commerce_returns where id = target_return for update;
    if not found or ret.order_id <> target_order then
      raise exception using errcode = '22023', message = 'Return does not belong to the order';
    end if;
    if ret.status = 'refund_pending' then
      update public.commerce_returns set status = 'refunded' where id = target_return;
    elsif ret.status <> 'refunded' then
      raise exception using errcode = '22023', message = 'Return is not awaiting a refund';
    end if;
  end if;
  select * into ful from public.commerce_fulfillments where order_id = target_order for update;
  if found and ful.status in ('shipped','delivered') then
    if target_return is null and not exists(select 1 from public.commerce_returns
        where order_id = target_order and status in ('received','refund_pending','refunded','closed')) then
      perform private.commerce_raise_operational_exception('refund_after_shipment', 'warning',
        'refund_after_shipment:' || target_order, null, null, target_order, 'refund', target_refund::text,
        jsonb_build_object('fulfillment_status', ful.status, 'order_status', ord.status));
      outcome := 'review_required';
    else
      outcome := 'return_linked';
    end if;
  elsif ord.status in ('refunded','cancelled') then
    select array_agg(id order by id) into ids from public.commerce_inventory_reservations
      where order_id = target_order and status in ('active','converted');
    if ids is not null then
      perform private.commerce_lock_inventory_levels(array(select distinct variant_id from public.commerce_inventory_reservations where id = any(ids)));
      released := private.commerce_release_reservation_rows(ids, array['active','converted'], 'refunded');
    end if;
    if ful.id is not null and ful.status not in ('cancelled','shipped','delivered') then
      update public.commerce_fulfillments set status = 'cancelled' where id = ful.id;
    end if;
    outcome := 'stock_released';
  else
    perform private.commerce_raise_operational_exception('refund_requires_review', 'warning',
      'refund_requires_review:' || target_order, null, null, target_order, 'refund', target_refund::text,
      jsonb_build_object('order_status', ord.status, 'fulfillment_status', ful.status));
    outcome := 'review_required';
  end if;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (null, 'operations.refund.recorded', 'order', target_order::text,
      jsonb_build_object('refund_id', target_refund, 'return_id', target_return, 'outcome', outcome,
        'released', released, 'actor', 'service'));
  return jsonb_build_object('status', outcome, 'released', released);
end;
$$;

create or replace function public.commerce_payment_captured(target_order uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select private.commerce_on_payment_captured(target_order);
$$;
comment on function public.commerce_payment_captured(uuid) is
  'Hook for the payment workstream: call after a verified provider capture is persisted. Service role only.';

create or replace function public.commerce_refund_recorded(target_order uuid, target_refund uuid, target_return uuid default null)
returns jsonb language sql security definer set search_path = '' as $$
  select private.commerce_on_refund_recorded(target_order, target_refund, target_return);
$$;
comment on function public.commerce_refund_recorded(uuid, uuid, uuid) is
  'Hook for the payment workstream: call after a verified refund row and order status are persisted. Service role only.';

-- Reconciliation detector: compares persisted balances with the ledger and the
-- reservation rows, and records any difference as an exception.
create or replace function public.commerce_detect_inventory_mismatches()
returns integer language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.commerce_require_operator_or_service(); r record; found_count integer := 0;
begin
  for r in
    select l.variant_id, l.location_id, l.on_hand, coalesce(m.total, 0) as ledger_total
    from public.commerce_inventory_levels l
    left join (select variant_id, location_id, sum(quantity_delta) as total
               from public.commerce_inventory_movements group by variant_id, location_id) m
      on m.variant_id = l.variant_id and m.location_id = l.location_id
    where l.on_hand <> coalesce(m.total, 0)
  loop
    perform private.commerce_raise_operational_exception('inventory_ledger_mismatch', 'critical',
      'inventory_ledger_mismatch:' || r.variant_id || ':' || r.location_id, r.variant_id, r.location_id, null,
      'inventory_level', r.variant_id || ':' || r.location_id,
      jsonb_build_object('on_hand', r.on_hand, 'ledger_total', r.ledger_total));
    found_count := found_count + 1;
  end loop;
  for r in
    select l.variant_id, l.location_id, l.reserved, coalesce(h.total, 0) as held
    from public.commerce_inventory_levels l
    left join (select variant_id, location_id, sum(quantity) as total from public.commerce_inventory_reservations
               where status in ('active','converted') group by variant_id, location_id) h
      on h.variant_id = l.variant_id and h.location_id = l.location_id
    where l.reserved <> coalesce(h.total, 0)
  loop
    perform private.commerce_raise_operational_exception('reservation_ledger_mismatch', 'critical',
      'reservation_ledger_mismatch:' || r.variant_id || ':' || r.location_id, r.variant_id, r.location_id, null,
      'inventory_level', r.variant_id || ':' || r.location_id,
      jsonb_build_object('reserved', r.reserved, 'held_by_reservations', r.held));
    found_count := found_count + 1;
  end loop;
  for r in
    select s.variant_id, s.on_hand, s.reserved, i.on_hand as projected_on_hand, i.reserved as projected_reserved
    from (select l.variant_id,
            coalesce(sum(l.on_hand) filter (where loc.active and loc.sellable), 0) as on_hand,
            coalesce(sum(l.reserved) filter (where loc.active and loc.sellable), 0) as reserved
          from public.commerce_inventory_levels l join public.commerce_stock_locations loc on loc.id = l.location_id
          group by l.variant_id) s
    left join public.commerce_inventory i on i.variant_id = s.variant_id
    where i.variant_id is null or i.on_hand <> s.on_hand or i.reserved <> s.reserved
  loop
    perform private.commerce_raise_operational_exception('inventory_projection_mismatch', 'warning',
      'inventory_projection_mismatch:' || r.variant_id, r.variant_id, null, null, 'commerce_inventory', r.variant_id::text,
      jsonb_build_object('ledger_on_hand', r.on_hand, 'ledger_reserved', r.reserved,
        'projected_on_hand', r.projected_on_hand, 'projected_reserved', r.projected_reserved));
    found_count := found_count + 1;
  end loop;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'operations.inventory.reconciled', 'inventory', null,
      jsonb_build_object('mismatches', found_count, 'actor', case when actor is null then 'service' else 'operator' end));
  return found_count;
end;
$$;

revoke all on function private.commerce_inventory_set_reserved(uuid,uuid,integer) from public, anon, authenticated, service_role;
revoke all on function private.commerce_lock_inventory_levels(uuid[]) from public, anon, authenticated, service_role;
revoke all on function private.commerce_release_reservation_rows(uuid[],text[],text) from public, anon, authenticated, service_role;
revoke all on function private.commerce_allocate_order_item(uuid,uuid,uuid,integer,text,timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.commerce_on_payment_captured(uuid) from public, anon, authenticated, service_role;
revoke all on function private.commerce_on_refund_recorded(uuid,uuid,uuid) from public, anon, authenticated, service_role;
revoke all on function public.commerce_reserve_order_inventory(uuid,integer) from public, anon, authenticated, service_role;
revoke all on function public.commerce_release_order_reservations(uuid,text) from public, anon, authenticated, service_role;
revoke all on function public.commerce_expire_inventory_reservations(integer) from public, anon, authenticated, service_role;
revoke all on function public.commerce_payment_captured(uuid) from public, anon, authenticated, service_role;
revoke all on function public.commerce_refund_recorded(uuid,uuid,uuid) from public, anon, authenticated, service_role;
revoke all on function public.commerce_detect_inventory_mismatches() from public, anon, authenticated, service_role;
-- Checkout and payment hooks: trusted server only.
grant execute on function public.commerce_reserve_order_inventory(uuid,integer) to service_role;
grant execute on function public.commerce_payment_captured(uuid) to service_role;
grant execute on function public.commerce_refund_recorded(uuid,uuid,uuid) to service_role;
-- Operator or trusted server; the function checks which.
grant execute on function public.commerce_release_order_reservations(uuid,text) to authenticated, service_role;
grant execute on function public.commerce_expire_inventory_reservations(integer) to authenticated, service_role;
grant execute on function public.commerce_detect_inventory_mismatches() to authenticated, service_role;
