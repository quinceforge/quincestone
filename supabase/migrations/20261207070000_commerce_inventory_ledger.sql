-- Commerce operations, part 1: stock locations, an append-only inventory movement
-- ledger, operator stock counts and the operational exception queue.
--
-- Invariants enforced here (see supabase/tests/commerce_inventory_ledger.sql):
--   * commerce_inventory_levels.on_hand changes only by inserting a movement, so
--     on_hand always equals the sum of movements for (variant, location);
--   * movements are append-only for every role, including service_role;
--   * on_hand never goes negative and never drops below reserved;
--   * commerce_inventory (per-variant, 20260907205712) becomes a derived projection
--     of sellable, active locations so the existing checkout availability read stays
--     truthful. Pre-existing commerce_inventory rows are not rewritten; they are
--     flagged as unledgered exceptions and stay unsellable until an operator count.
-- No stock, location or supplier is created by this migration.

create table public.commerce_stock_locations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  kind text not null check (kind in ('warehouse','store','supplier','returns')),
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  allocation_priority integer not null default 100 check (allocation_priority between 0 and 1000),
  sellable boolean not null default true,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.commerce_stock_locations is
  'Physical or contractual stock locations. Only active, sellable locations are allocated at checkout.';

create table public.commerce_inventory_levels (
  variant_id uuid not null references public.commerce_variants(id) on delete restrict,
  location_id uuid not null references public.commerce_stock_locations(id) on delete restrict,
  on_hand integer not null default 0 check (on_hand >= 0),
  reserved integer not null default 0 check (reserved >= 0),
  available integer generated always as (on_hand - reserved) stored,
  updated_at timestamptz not null default now(),
  primary key (variant_id, location_id),
  constraint commerce_inventory_levels_reserved_within_on_hand check (reserved <= on_hand)
);
create index commerce_inventory_levels_location_idx on public.commerce_inventory_levels(location_id);
comment on table public.commerce_inventory_levels is
  'Per variant and location stock. on_hand is maintained only by commerce_inventory_movements; reserved only by reservation commands.';

create table public.commerce_inventory_movements (
  id bigint generated always as identity primary key,
  variant_id uuid not null references public.commerce_variants(id) on delete restrict,
  location_id uuid not null references public.commerce_stock_locations(id) on delete restrict,
  quantity_delta integer not null check (quantity_delta <> 0 and abs(quantity_delta) <= 1000000),
  reason text not null check (reason in ('count_adjustment','purchase_receipt','fulfillment_shipment','return_restock')),
  reference_type text not null check (reference_type in ('inventory_count','purchase_order_receipt','fulfillment','return')),
  reference_id uuid not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  note text check (note is null or char_length(note) <= 2000),
  resulting_on_hand integer not null check (resulting_on_hand >= 0),
  created_at timestamptz not null default now()
);
-- One movement per variant and location per business reference makes every
-- posting command idempotent at the database boundary.
create unique index commerce_inventory_movements_reference_uidx
  on public.commerce_inventory_movements(reference_type, reference_id, variant_id, location_id);
create index commerce_inventory_movements_level_idx
  on public.commerce_inventory_movements(variant_id, location_id, id);
comment on table public.commerce_inventory_movements is
  'Append-only stock ledger. on_hand of a level is always the sum of its movements.';

create table public.commerce_inventory_counts (
  id uuid primary key default gen_random_uuid(),
  request_key uuid not null unique,
  variant_id uuid not null references public.commerce_variants(id) on delete restrict,
  location_id uuid not null references public.commerce_stock_locations(id) on delete restrict,
  counted_quantity integer not null check (counted_quantity between 0 and 1000000),
  previous_on_hand integer not null check (previous_on_hand >= 0),
  reserved_at_count integer not null check (reserved_at_count >= 0),
  quantity_delta integer not null,
  outcome text not null check (outcome in ('applied','unchanged','rejected_below_reserved')),
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  counted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index commerce_inventory_counts_level_idx on public.commerce_inventory_counts(variant_id, location_id, created_at desc);

create table public.commerce_operational_exceptions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in (
    'reservation_expired','negative_stock_attempt','inventory_ledger_mismatch',
    'reservation_ledger_mismatch','inventory_projection_mismatch','count_discrepancy',
    'capture_without_reservation','refund_requires_review','refund_after_shipment',
    'over_receipt_attempt','supplier_verification_failed','legacy_inventory_unledgered')),
  severity text not null check (severity in ('info','warning','critical')),
  status text not null default 'open' check (status in ('open','acknowledged','resolved','dismissed')),
  dedupe_key text not null check (char_length(dedupe_key) between 1 and 300),
  variant_id uuid references public.commerce_variants(id) on delete set null,
  location_id uuid references public.commerce_stock_locations(id) on delete set null,
  order_id uuid references public.commerce_orders(id) on delete set null,
  reference_type text check (reference_type is null or char_length(reference_type) between 1 and 80),
  reference_id text check (reference_id is null or char_length(reference_id) between 1 and 200),
  details jsonb not null default '{}'::jsonb,
  occurrences integer not null default 1 check (occurrences >= 1),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  triaged_by uuid references auth.users(id) on delete set null,
  triaged_at timestamptz,
  resolution_note text check (resolution_note is null or char_length(resolution_note) between 10 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- While an exception is unresolved, repeated signals increment one row.
create unique index commerce_operational_exceptions_open_uidx
  on public.commerce_operational_exceptions(dedupe_key) where status in ('open','acknowledged');
create index commerce_operational_exceptions_queue_idx
  on public.commerce_operational_exceptions(status, severity, last_seen_at desc);
comment on table public.commerce_operational_exceptions is
  'Persisted operational signals for Admin triage. Written only by governed commands and detectors.';

do $$ declare t text; begin
  foreach t in array array['commerce_stock_locations','commerce_operational_exceptions'] loop
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function private.commerce_touch_updated_at()', t, t);
  end loop;
end $$;

-- Browser roles get nothing. Admin reads through its separately authorized
-- service-role server client; every mutation is a governed function below.
alter table public.commerce_stock_locations enable row level security;
alter table public.commerce_inventory_levels enable row level security;
alter table public.commerce_inventory_movements enable row level security;
alter table public.commerce_inventory_counts enable row level security;
alter table public.commerce_operational_exceptions enable row level security;
revoke all on table public.commerce_stock_locations, public.commerce_inventory_levels,
  public.commerce_inventory_movements, public.commerce_inventory_counts,
  public.commerce_operational_exceptions from public, anon, authenticated, service_role;
grant select on table public.commerce_stock_locations, public.commerce_inventory_levels,
  public.commerce_inventory_movements, public.commerce_inventory_counts,
  public.commerce_operational_exceptions to service_role;

-- The legacy per-variant table previously allowed operator DML through RLS.
-- It is now a projection: readable, never directly writable by API roles.
drop policy if exists commerce_inventory_ops on public.commerce_inventory;
create policy commerce_inventory_ops_read on public.commerce_inventory
  for select to authenticated using (private.is_platform_operator((select auth.uid())));
revoke insert, update, delete, truncate on public.commerce_inventory from public, anon, authenticated, service_role;
revoke all on public.commerce_inventory from anon;
grant select on public.commerce_inventory to service_role;

-- Guarded write markers. Only functions in this file set them, transaction-locally.
create or replace function private.commerce_inventory_guard_levels()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if (new.on_hand <> 0 and coalesce(current_setting('quincestone.inventory_write', true), '') <> 'movement')
       or (new.reserved <> 0 and coalesce(current_setting('quincestone.inventory_write', true), '') <> 'reservation') then
      raise exception using errcode = '42501', message = 'Inventory levels change only through the movement ledger and reservations';
    end if;
    return new;
  end if;
  if new.variant_id <> old.variant_id or new.location_id <> old.location_id then
    raise exception using errcode = '42501', message = 'Inventory level identity is immutable';
  end if;
  if new.on_hand is distinct from old.on_hand
     and coalesce(current_setting('quincestone.inventory_write', true), '') <> 'movement' then
    raise exception using errcode = '42501', message = 'on_hand changes only through the movement ledger';
  end if;
  if new.reserved is distinct from old.reserved
     and coalesce(current_setting('quincestone.inventory_write', true), '') <> 'reservation' then
    raise exception using errcode = '42501', message = 'reserved changes only through reservation commands';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger commerce_inventory_levels_guard before insert or update on public.commerce_inventory_levels
  for each row execute function private.commerce_inventory_guard_levels();

create or replace function private.commerce_inventory_block_level_delete()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = '42501', message = 'Inventory levels are permanent ledger state';
end;
$$;
create trigger commerce_inventory_levels_no_delete before delete on public.commerce_inventory_levels
  for each row execute function private.commerce_inventory_block_level_delete();
create trigger commerce_inventory_levels_no_truncate before truncate on public.commerce_inventory_levels
  for each statement execute function private.commerce_inventory_block_level_delete();

create or replace function private.commerce_inventory_block_ledger_rewrite()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = '42501', message = 'Inventory ledger records are append-only';
end;
$$;
create trigger commerce_inventory_movements_append_only before update or delete on public.commerce_inventory_movements
  for each row execute function private.commerce_inventory_block_ledger_rewrite();
create trigger commerce_inventory_movements_no_truncate before truncate on public.commerce_inventory_movements
  for each statement execute function private.commerce_inventory_block_ledger_rewrite();
create trigger commerce_inventory_counts_append_only before update or delete on public.commerce_inventory_counts
  for each row execute function private.commerce_inventory_block_ledger_rewrite();

-- Posting a movement is the only way on_hand changes. The level row is locked,
-- the result validated, and the resulting balance recorded on the movement.
create or replace function private.commerce_inventory_apply_movement()
returns trigger language plpgsql security definer set search_path = '' as $$
declare level public.commerce_inventory_levels%rowtype;
begin
  insert into public.commerce_inventory_levels(variant_id, location_id)
    values (new.variant_id, new.location_id) on conflict do nothing;
  select * into level from public.commerce_inventory_levels
    where variant_id = new.variant_id and location_id = new.location_id for update;
  if level.on_hand + new.quantity_delta < 0 then
    raise exception using errcode = '23514', message = 'Inventory movement would make on-hand negative';
  end if;
  if level.on_hand + new.quantity_delta < level.reserved then
    raise exception using errcode = '23514', message = 'Inventory movement would leave reservations uncovered';
  end if;
  new.resulting_on_hand := level.on_hand + new.quantity_delta;
  new.created_at := now();
  perform set_config('quincestone.inventory_write', 'movement', true);
  update public.commerce_inventory_levels set on_hand = new.resulting_on_hand
    where variant_id = new.variant_id and location_id = new.location_id;
  perform set_config('quincestone.inventory_write', '', true);
  return new;
end;
$$;
create trigger commerce_inventory_movements_apply before insert on public.commerce_inventory_movements
  for each row execute function private.commerce_inventory_apply_movement();

-- Keep the legacy per-variant availability (read by Shop checkout) derived from
-- active, sellable locations only.
create or replace function private.commerce_inventory_refresh_projection(target_variant uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare total_on_hand integer; total_reserved integer;
begin
  select coalesce(sum(l.on_hand), 0), coalesce(sum(l.reserved), 0)
    into total_on_hand, total_reserved
  from public.commerce_inventory_levels l
  join public.commerce_stock_locations s on s.id = l.location_id
  where l.variant_id = target_variant and s.active and s.sellable;
  insert into public.commerce_inventory(variant_id, on_hand, reserved)
    values (target_variant, total_on_hand, total_reserved)
  on conflict (variant_id) do update set on_hand = excluded.on_hand, reserved = excluded.reserved;
end;
$$;

create or replace function private.commerce_inventory_level_projection()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.commerce_inventory_refresh_projection(new.variant_id);
  return null;
end;
$$;
create trigger commerce_inventory_levels_projection after insert or update on public.commerce_inventory_levels
  for each row execute function private.commerce_inventory_level_projection();

create or replace function private.commerce_inventory_location_projection()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if new.active is distinct from old.active or new.sellable is distinct from old.sellable then
    for v in select variant_id from public.commerce_inventory_levels where location_id = new.id order by variant_id loop
      perform private.commerce_inventory_refresh_projection(v);
    end loop;
  end if;
  return null;
end;
$$;
create trigger commerce_stock_locations_projection after update on public.commerce_stock_locations
  for each row execute function private.commerce_inventory_location_projection();

-- Exceptions: insert or increment the unresolved row with the same dedupe key.
create or replace function private.commerce_raise_operational_exception(
  target_kind text, target_severity text, target_dedupe_key text,
  target_variant uuid default null, target_location uuid default null, target_order uuid default null,
  target_reference_type text default null, target_reference_id text default null,
  target_details jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare exception_id uuid;
begin
  insert into public.commerce_operational_exceptions(kind, severity, dedupe_key, variant_id, location_id,
    order_id, reference_type, reference_id, details)
  values (target_kind, target_severity, target_dedupe_key, target_variant, target_location, target_order,
    target_reference_type, target_reference_id, coalesce(target_details, '{}'::jsonb))
  on conflict (dedupe_key) where status in ('open','acknowledged') do update
    set occurrences = public.commerce_operational_exceptions.occurrences + 1,
        last_seen_at = now(),
        details = excluded.details,
        severity = case when excluded.severity = 'critical' then 'critical'
          when excluded.severity = 'warning' and public.commerce_operational_exceptions.severity = 'info' then 'warning'
          else public.commerce_operational_exceptions.severity end
  returning id into exception_id;
  return exception_id;
end;
$$;

create or replace function private.commerce_require_operator()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not private.is_platform_operator(actor) then
    raise exception using errcode = '42501', message = 'Platform operator authority required';
  end if;
  return actor;
end;
$$;

create or replace function private.commerce_require_admin()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not private.is_platform_admin(actor) then
    raise exception using errcode = '42501', message = 'Platform administrator authority required';
  end if;
  return actor;
end;
$$;

-- Trusted server jobs use the service role key; operators act as themselves.
create or replace function private.commerce_require_operator_or_service()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if coalesce(auth.role(), '') = 'service_role' and actor is null then return null; end if;
  if actor is null or not private.is_platform_operator(actor) then
    raise exception using errcode = '42501', message = 'Platform operator or trusted server authority required';
  end if;
  return actor;
end;
$$;

-- Location configuration is an administrator decision.
create or replace function public.commerce_create_stock_location(target_code text, target_name text,
  target_kind text, target_country text, target_priority integer, target_sellable boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.commerce_require_admin(); created uuid;
begin
  if target_code is null or target_code !~ '^[a-z0-9][a-z0-9-]{1,39}$'
     or target_name is null or char_length(btrim(target_name)) not between 1 and 120
     or target_kind is null or target_kind not in ('warehouse','store','supplier','returns')
     or (target_country is not null and target_country !~ '^[A-Z]{2}$')
     or target_priority is null or target_priority not between 0 and 1000 or target_sellable is null then
    raise exception using errcode = '22023', message = 'Invalid stock location';
  end if;
  insert into public.commerce_stock_locations(code, name, kind, country_code, allocation_priority, sellable, created_by)
    values (target_code, btrim(target_name), target_kind, target_country, target_priority,
      target_sellable and target_kind <> 'returns', actor)
    returning id into created;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'inventory.location.created', 'stock_location', created::text,
      jsonb_build_object('code', target_code, 'kind', target_kind, 'sellable', target_sellable and target_kind <> 'returns'));
  return created;
end;
$$;

create or replace function public.commerce_set_stock_location_state(target_location uuid, target_active boolean,
  target_sellable boolean, note text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.commerce_require_admin(); loc public.commerce_stock_locations%rowtype;
begin
  if target_active is null or target_sellable is null or note is null or char_length(btrim(note)) not between 10 and 2000 then
    raise exception using errcode = '22023', message = 'Location state and a reason are required';
  end if;
  select * into loc from public.commerce_stock_locations where id = target_location for update;
  if not found then raise exception using errcode = '22023', message = 'Stock location not found'; end if;
  if target_sellable and loc.kind = 'returns' then
    raise exception using errcode = '22023', message = 'Returns locations are never sellable';
  end if;
  if not target_active and exists(select 1 from public.commerce_inventory_levels where location_id = target_location and reserved > 0) then
    raise exception using errcode = '23514', message = 'Release or fulfil reservations before deactivating a location';
  end if;
  update public.commerce_stock_locations set active = target_active, sellable = target_sellable and target_active
    where id = target_location;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'inventory.location.state_changed', 'stock_location', target_location::text,
      jsonb_build_object('active', target_active, 'sellable', target_sellable and target_active, 'note', btrim(note)));
  return true;
end;
$$;

-- Operator stock count. One transaction writes the count record, the ledger
-- movement for the difference, the exception (if any) and the audit event.
-- A count below current reservations is refused and persisted as an exception
-- instead of producing negative availability; the response says so explicitly.
create or replace function public.commerce_record_inventory_count(target_variant uuid, target_location uuid,
  target_counted integer, target_reason text, target_request_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.commerce_require_operator();
  prior public.commerce_inventory_counts%rowtype;
  level public.commerce_inventory_levels%rowtype;
  count_id uuid := gen_random_uuid();
  delta integer;
  result_outcome text;
begin
  if target_variant is null or target_location is null or target_request_key is null
     or target_counted is null or target_counted not between 0 and 1000000
     or target_reason is null or char_length(btrim(target_reason)) not between 3 and 500 then
    raise exception using errcode = '22023', message = 'Variant, location, counted quantity, reason and request key are required';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('commerce_inventory_count:' || target_request_key::text, 0));
  select * into prior from public.commerce_inventory_counts c where c.request_key = target_request_key;
  if found then
    if prior.variant_id <> target_variant or prior.location_id <> target_location or prior.counted_quantity <> target_counted then
      raise exception using errcode = '22023', message = 'Request key was already used for a different count';
    end if;
    return jsonb_build_object('count_id', prior.id, 'outcome', prior.outcome, 'previous_on_hand', prior.previous_on_hand,
      'counted_quantity', prior.counted_quantity, 'quantity_delta', prior.quantity_delta, 'replayed', true);
  end if;
  if not exists(select 1 from public.commerce_variants where id = target_variant) then
    raise exception using errcode = '22023', message = 'Variant not found';
  end if;
  if not exists(select 1 from public.commerce_stock_locations where id = target_location and active) then
    raise exception using errcode = '22023', message = 'Active stock location required';
  end if;
  insert into public.commerce_inventory_levels(variant_id, location_id) values (target_variant, target_location)
    on conflict do nothing;
  select * into level from public.commerce_inventory_levels
    where variant_id = target_variant and location_id = target_location for update;
  delta := target_counted - level.on_hand;
  result_outcome := case when target_counted < level.reserved then 'rejected_below_reserved'
    when delta = 0 then 'unchanged' else 'applied' end;
  insert into public.commerce_inventory_counts(id, request_key, variant_id, location_id, counted_quantity,
    previous_on_hand, reserved_at_count, quantity_delta, outcome, reason, counted_by)
  values (count_id, target_request_key, target_variant, target_location, target_counted, level.on_hand, level.reserved,
    case when result_outcome = 'applied' then delta else 0 end, result_outcome, btrim(target_reason), actor);
  if result_outcome = 'rejected_below_reserved' then
    perform private.commerce_raise_operational_exception('negative_stock_attempt', 'critical',
      'negative_stock_attempt:' || target_variant || ':' || target_location, target_variant, target_location, null,
      'inventory_count', count_id::text,
      jsonb_build_object('counted_quantity', target_counted, 'on_hand', level.on_hand, 'reserved', level.reserved,
        'shortfall', level.reserved - target_counted));
  elsif result_outcome = 'applied' then
    insert into public.commerce_inventory_movements(variant_id, location_id, quantity_delta, reason,
      reference_type, reference_id, actor_user_id, note, resulting_on_hand)
    values (target_variant, target_location, delta, 'count_adjustment', 'inventory_count', count_id, actor, btrim(target_reason), 0);
    perform private.commerce_raise_operational_exception('count_discrepancy', 'warning',
      'count_discrepancy:' || target_variant || ':' || target_location, target_variant, target_location, null,
      'inventory_count', count_id::text,
      jsonb_build_object('previous_on_hand', level.on_hand, 'counted_quantity', target_counted, 'quantity_delta', delta));
  end if;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'inventory.count.recorded', 'inventory_count', count_id::text,
      jsonb_build_object('variant_id', target_variant, 'location_id', target_location, 'outcome', result_outcome,
        'previous_on_hand', level.on_hand, 'counted_quantity', target_counted, 'reason', btrim(target_reason)));
  return jsonb_build_object('count_id', count_id, 'outcome', result_outcome, 'previous_on_hand', level.on_hand,
    'counted_quantity', target_counted, 'quantity_delta', case when result_outcome = 'applied' then delta else 0 end,
    'replayed', false);
end;
$$;

-- Operator triage of persisted exceptions. Closing requires a written reason.
create or replace function public.commerce_triage_operational_exception(target_exception uuid,
  expected_status text, target_status text, note text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.commerce_require_operator(); ex public.commerce_operational_exceptions%rowtype;
begin
  select * into ex from public.commerce_operational_exceptions where id = target_exception for update;
  if not found then raise exception using errcode = '22023', message = 'Exception not found'; end if;
  if expected_status is null or ex.status <> expected_status then
    raise exception using errcode = '40001', message = 'Exception changed; reload before triage';
  end if;
  if not ((ex.status = 'open' and target_status in ('acknowledged','resolved','dismissed'))
       or (ex.status = 'acknowledged' and target_status in ('resolved','dismissed'))) then
    raise exception using errcode = '22023', message = 'Exception transition not allowed';
  end if;
  if target_status in ('resolved','dismissed') and (note is null or char_length(btrim(note)) not between 10 and 2000) then
    raise exception using errcode = '22023', message = 'A resolution note is required';
  end if;
  update public.commerce_operational_exceptions set status = target_status, triaged_by = actor, triaged_at = now(),
    resolution_note = case when note is null then resolution_note else btrim(note) end
    where id = target_exception;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'operations.exception.triaged', 'operational_exception', target_exception::text,
      jsonb_build_object('from', ex.status, 'to', target_status, 'kind', ex.kind, 'note', nullif(btrim(coalesce(note,'')), '')));
  return true;
end;
$$;

-- Existing per-variant balances were never ledgered. They are not rewritten or
-- assumed to be real; each one becomes an exception for an operator to count.
insert into public.commerce_operational_exceptions(kind, severity, dedupe_key, variant_id, reference_type, reference_id, details)
select 'legacy_inventory_unledgered', 'warning', 'legacy_inventory_unledgered:' || i.variant_id, i.variant_id,
  'commerce_inventory', i.variant_id::text,
  jsonb_build_object('legacy_on_hand', i.on_hand, 'legacy_reserved', i.reserved)
from public.commerce_inventory i
where i.on_hand <> 0 or i.reserved <> 0
on conflict do nothing;

-- Function privileges: nothing is callable by default.
revoke all on function private.commerce_inventory_guard_levels() from public, anon, authenticated, service_role;
revoke all on function private.commerce_inventory_block_level_delete() from public, anon, authenticated, service_role;
revoke all on function private.commerce_inventory_block_ledger_rewrite() from public, anon, authenticated, service_role;
revoke all on function private.commerce_inventory_apply_movement() from public, anon, authenticated, service_role;
revoke all on function private.commerce_inventory_refresh_projection(uuid) from public, anon, authenticated, service_role;
revoke all on function private.commerce_inventory_level_projection() from public, anon, authenticated, service_role;
revoke all on function private.commerce_inventory_location_projection() from public, anon, authenticated, service_role;
revoke all on function private.commerce_raise_operational_exception(text,text,text,uuid,uuid,uuid,text,text,jsonb) from public, anon, authenticated, service_role;
revoke all on function private.commerce_require_operator() from public, anon, authenticated, service_role;
revoke all on function private.commerce_require_admin() from public, anon, authenticated, service_role;
revoke all on function private.commerce_require_operator_or_service() from public, anon, authenticated, service_role;
revoke all on function public.commerce_create_stock_location(text,text,text,text,integer,boolean) from public, anon, authenticated, service_role;
revoke all on function public.commerce_set_stock_location_state(uuid,boolean,boolean,text) from public, anon, authenticated, service_role;
revoke all on function public.commerce_record_inventory_count(uuid,uuid,integer,text,uuid) from public, anon, authenticated, service_role;
revoke all on function public.commerce_triage_operational_exception(uuid,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.commerce_create_stock_location(text,text,text,text,integer,boolean) to authenticated;
grant execute on function public.commerce_set_stock_location_state(uuid,boolean,boolean,text) to authenticated;
grant execute on function public.commerce_record_inventory_count(uuid,uuid,integer,text,uuid) to authenticated;
grant execute on function public.commerce_triage_operational_exception(uuid,text,text,text) to authenticated;
