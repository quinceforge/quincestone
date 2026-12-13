-- Commerce operations, part 4: fulfillment state machine and governed returns.
--
-- Supersedes, for commerce_returns / commerce_return_items, the customer
-- "for all" self policy of 20260907205712 (customers could insert and update
-- their own return rows directly). The read-only policies and column grants
-- below are identical to those proposed in open PR #162
-- (20261206032000_account_customer_return_authority.sql) so either order of
-- application converges on the same state.
-- Operators also lose direct DML on fulfillments and returns: every transition
-- now goes through an audited command. Trusted service-role grants are unchanged.

alter table public.commerce_returns
  add column request_key uuid,
  add column decided_by uuid references auth.users(id) on delete set null,
  add column decided_at timestamptz,
  add column received_location_id uuid references public.commerce_stock_locations(id) on delete restrict,
  add column received_at timestamptz;
create unique index commerce_returns_customer_request_uidx on public.commerce_returns(customer_id, request_key)
  where request_key is not null;
create index commerce_returns_order_idx on public.commerce_returns(order_id);

alter table public.commerce_return_items
  add column restocked_quantity integer not null default 0,
  add constraint commerce_return_items_restocked_within_quantity check (restocked_quantity between 0 and quantity);

drop policy if exists commerce_return_self on public.commerce_returns;
create policy commerce_return_self on public.commerce_returns
for select to authenticated
using (
  exists (
    select 1 from public.commerce_orders o
    join public.commerce_customers c on c.id = o.customer_id
    where o.id = commerce_returns.order_id
      and o.customer_id = commerce_returns.customer_id
      and c.auth_user_id = (select auth.uid())
  )
);

drop policy if exists commerce_return_items_self on public.commerce_return_items;
create policy commerce_return_items_self on public.commerce_return_items
for select to authenticated
using (
  exists (
    select 1 from public.commerce_returns r
    join public.commerce_orders o on o.id = r.order_id and o.customer_id = r.customer_id
    join public.commerce_customers c on c.id = o.customer_id
    join public.commerce_order_items i on i.order_id = o.id
    where r.id = commerce_return_items.return_id
      and i.id = commerce_return_items.order_item_id
      and c.auth_user_id = (select auth.uid())
  )
);

revoke all on table public.commerce_returns, public.commerce_return_items from public, anon, authenticated;
grant select (id, order_id, customer_id, status, reason, created_at, updated_at)
  on public.commerce_returns to authenticated;
grant select on public.commerce_return_items to authenticated;
revoke insert, update, delete, truncate on public.commerce_fulfillments from public, anon, authenticated;

-- Fulfillment state machine. Shipping consumes the captured reservations:
-- reserved and on_hand both drop by the shipped quantity via the ledger.
create or replace function public.commerce_transition_fulfillment(target_fulfillment uuid, expected_status text,
  target_status text, target_carrier text, target_tracking_number text, target_tracking_url text, note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.commerce_require_operator();
  ful public.commerce_fulfillments%rowtype;
  ord public.commerce_orders%rowtype;
  r record;
  shipped_units integer := 0;
begin
  select * into ful from public.commerce_fulfillments where id = target_fulfillment;
  if not found then raise exception using errcode = '22023', message = 'Fulfillment not found'; end if;
  -- Order first, then fulfillment, then levels: the lock order used by the payment hooks.
  select * into ord from public.commerce_orders where id = ful.order_id for update;
  select * into ful from public.commerce_fulfillments where id = target_fulfillment for update;
  if expected_status is null or ful.status <> expected_status then
    raise exception using errcode = '40001', message = 'Fulfillment changed; reload before acting';
  end if;
  if not ((ful.status = 'required' and target_status in ('reviewing','cancelled'))
       or (ful.status = 'reviewing' and target_status in ('approved','cancelled'))
       or (ful.status = 'approved' and target_status in ('ordered','processing','cancelled'))
       or (ful.status = 'ordered' and target_status in ('processing','shipped','cancelled'))
       or (ful.status = 'processing' and target_status in ('shipped','cancelled'))
       or (ful.status = 'shipped' and target_status = 'delivered')
       or (ful.status = 'cancelled' and target_status = 'required')) then
    raise exception using errcode = '22023', message = 'Fulfillment transition not allowed';
  end if;
  if target_status in ('approved','ordered','processing','shipped','required') and ord.status not in ('paid','fulfillment_required') then
    raise exception using errcode = '23514', message = 'Order is not paid and open for fulfillment';
  end if;
  if target_status = 'cancelled' and (note is null or char_length(btrim(note)) not between 10 and 2000) then
    raise exception using errcode = '22023', message = 'A cancellation reason is required';
  end if;
  if target_status = 'shipped' then
    if target_carrier is null or char_length(btrim(target_carrier)) not between 2 and 80
       or (target_tracking_number is not null and char_length(btrim(target_tracking_number)) not between 3 and 120)
       or (target_tracking_url is not null and (target_tracking_url !~ '^https://[^\s]+$' or char_length(target_tracking_url) > 500)) then
      raise exception using errcode = '22023', message = 'Carrier and valid tracking details are required to ship';
    end if;
    if exists(
      select 1 from public.commerce_order_items i join public.commerce_variants v on v.id = i.variant_id
      where i.order_id = ord.id and v.inventory_policy <> 'supplier'
        and i.quantity <> coalesce((select sum(x.quantity) from public.commerce_inventory_reservations x
          where x.order_item_id = i.id and x.status = 'converted'), 0)) then
      raise exception using errcode = '23514', message = 'Captured stock does not cover every line; resolve the stock exception first';
    end if;
    perform private.commerce_lock_inventory_levels(array(select distinct variant_id from public.commerce_inventory_reservations
      where order_id = ord.id and status = 'converted'));
    perform 1 from public.commerce_inventory_reservations where order_id = ord.id and status = 'converted'
      order by variant_id, location_id, id for update;
    -- One ledger movement per variant and location, however many holds it consumed.
    for r in select variant_id, location_id, sum(quantity)::integer as quantity
      from public.commerce_inventory_reservations where order_id = ord.id and status = 'converted'
      group by variant_id, location_id order by variant_id, location_id
    loop
      perform private.commerce_inventory_set_reserved(r.variant_id, r.location_id, -r.quantity);
      insert into public.commerce_inventory_movements(variant_id, location_id, quantity_delta, reason, reference_type,
        reference_id, actor_user_id, note, resulting_on_hand)
      values (r.variant_id, r.location_id, -r.quantity, 'fulfillment_shipment', 'fulfillment', ful.id, actor,
        'Order ' || ord.order_number, 0);
      shipped_units := shipped_units + r.quantity;
    end loop;
    update public.commerce_inventory_reservations set status = 'fulfilled', fulfilled_at = now()
      where order_id = ord.id and status = 'converted';
    update public.commerce_fulfillments set status = 'shipped', carrier = btrim(target_carrier),
      tracking_number = nullif(btrim(coalesce(target_tracking_number, '')), ''), tracking_url = target_tracking_url,
      shipped_at = now() where id = ful.id;
    update public.commerce_orders set status = 'fulfilled', fulfilled_at = now() where id = ord.id;
  elsif target_status = 'delivered' then
    update public.commerce_fulfillments set status = 'delivered', delivered_at = now() where id = ful.id;
    if ord.status = 'fulfilled' then
      update public.commerce_orders set status = 'delivered', delivered_at = now() where id = ord.id;
    end if;
  elsif target_status = 'approved' then
    update public.commerce_fulfillments set status = 'approved', human_approved_by = actor where id = ful.id;
  else
    update public.commerce_fulfillments set status = target_status where id = ful.id;
  end if;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'fulfillment.' || target_status, 'fulfillment', ful.id::text,
      jsonb_build_object('order_id', ord.id, 'from', ful.status, 'to', target_status, 'shipped_units', shipped_units,
        'note', nullif(btrim(coalesce(note, '')), '')));
  return jsonb_build_object('status', target_status, 'shipped_units', shipped_units);
end;
$$;

-- Account customers request returns for their own shipped orders. Identity comes
-- from the session, never from the request; quantities are bounded by what was
-- ordered minus what is already under a non-rejected return.
create or replace function public.commerce_request_return(target_order uuid, target_items jsonb, target_reason text,
  target_request_key uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  cust public.commerce_customers%rowtype;
  ord public.commerce_orders%rowtype;
  prior public.commerce_returns%rowtype;
  created uuid;
  entry jsonb;
  item public.commerce_order_items%rowtype;
  already integer;
begin
  if uid is null then raise exception using errcode = '42501', message = 'Authentication required'; end if;
  select * into cust from public.commerce_customers where auth_user_id = uid;
  if not found or cust.status <> 'active' then
    raise exception using errcode = '42501', message = 'An active customer relationship is required';
  end if;
  if target_order is null or target_request_key is null
     or target_reason is null or char_length(btrim(target_reason)) not between 10 and 1000
     or target_items is null or jsonb_typeof(target_items) <> 'array' or jsonb_array_length(target_items) not between 1 and 50 then
    raise exception using errcode = '22023', message = 'Order, items, a reason and a request key are required';
  end if;
  select * into ord from public.commerce_orders where id = target_order for update;
  if not found or ord.customer_id is distinct from cust.id then
    raise exception using errcode = '42501', message = 'Order not found for this customer';
  end if;
  select * into prior from public.commerce_returns where customer_id = cust.id and request_key = target_request_key;
  if found then
    if prior.order_id <> target_order then
      raise exception using errcode = '22023', message = 'Request key was already used for a different return';
    end if;
    return prior.id;
  end if;
  if ord.status not in ('fulfilled','delivered') then
    raise exception using errcode = '22023', message = 'Only shipped orders can be returned';
  end if;
  if (select count(distinct value->>'order_item_id') from jsonb_array_elements(target_items)) <> jsonb_array_length(target_items) then
    raise exception using errcode = '22023', message = 'Each order line may appear once';
  end if;
  insert into public.commerce_returns(order_id, customer_id, status, reason, request_key)
    values (target_order, cust.id, 'requested', btrim(target_reason), target_request_key)
    returning id into created;
  for entry in select value from jsonb_array_elements(target_items) loop
    if jsonb_typeof(entry) <> 'object' or (entry->>'order_item_id') !~ '^[0-9a-fA-F-]{36}$'
       or jsonb_typeof(entry->'quantity') <> 'number' or (entry->>'quantity') !~ '^[0-9]+$' or (entry->>'quantity')::integer < 1 then
      raise exception using errcode = '22023', message = 'Each item needs order_item_id and a positive integer quantity';
    end if;
    select * into item from public.commerce_order_items where id = (entry->>'order_item_id')::uuid and order_id = target_order;
    if not found then raise exception using errcode = '22023', message = 'Item does not belong to the order'; end if;
    select coalesce(sum(ri.quantity), 0) into already
      from public.commerce_return_items ri join public.commerce_returns r on r.id = ri.return_id
      where ri.order_item_id = item.id and r.status <> 'rejected';
    if already + (entry->>'quantity')::integer > item.quantity then
      raise exception using errcode = '22023', message = 'Requested quantity exceeds what can be returned';
    end if;
    insert into public.commerce_return_items(return_id, order_item_id, quantity)
      values (created, item.id, (entry->>'quantity')::integer);
  end loop;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (uid, 'return.requested', 'return', created::text,
      jsonb_build_object('order_id', target_order, 'items', jsonb_array_length(target_items)));
  return created;
end;
$$;

create or replace function public.commerce_transition_return(target_return uuid, expected_status text, target_status text, note text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.commerce_require_operator(); ret public.commerce_returns%rowtype;
begin
  select * into ret from public.commerce_returns where id = target_return for update;
  if not found then raise exception using errcode = '22023', message = 'Return not found'; end if;
  if expected_status is null or ret.status <> expected_status then
    raise exception using errcode = '40001', message = 'Return changed; reload before deciding';
  end if;
  if not ((ret.status = 'requested' and target_status in ('reviewing','approved','rejected'))
       or (ret.status = 'reviewing' and target_status in ('approved','rejected'))
       or (ret.status = 'approved' and target_status in ('in_transit','closed'))
       or (ret.status = 'received' and target_status in ('refund_pending','closed'))
       or (ret.status in ('rejected','refunded') and target_status = 'closed')) then
    raise exception using errcode = '22023', message = 'Return transition not allowed';
  end if;
  if target_status in ('approved','rejected','closed') and (note is null or char_length(btrim(note)) not between 10 and 2000) then
    raise exception using errcode = '22023', message = 'A decision note is required';
  end if;
  update public.commerce_returns set status = target_status,
    decided_by = case when target_status in ('approved','rejected') then actor else decided_by end,
    decided_at = case when target_status in ('approved','rejected') then now() else decided_at end,
    notes = case when note is null or btrim(note) = '' then notes
      else concat_ws(E'\n', notes, to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') || ' ' || target_status || ': ' || btrim(note)) end
    where id = target_return;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'return.' || target_status, 'return', target_return::text,
      jsonb_build_object('order_id', ret.order_id, 'from', ret.status, 'to', target_status, 'note', nullif(btrim(coalesce(note, '')), '')));
  return true;
end;
$$;

-- Accepting a returned parcel: restock what is resellable into a location via
-- the ledger, in the same transaction as the return state and audit.
create or replace function public.commerce_receive_return(target_return uuid, expected_status text, target_location uuid,
  target_restock jsonb, note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.commerce_require_operator();
  ret public.commerce_returns%rowtype;
  entry jsonb;
  ri record;
  qty integer;
  restocked integer := 0;
  returned integer;
  disposition_value text;
begin
  select * into ret from public.commerce_returns where id = target_return for update;
  if not found then raise exception using errcode = '22023', message = 'Return not found'; end if;
  if expected_status is null or ret.status <> expected_status then
    raise exception using errcode = '40001', message = 'Return changed; reload before receiving';
  end if;
  if ret.status not in ('approved','in_transit') then
    raise exception using errcode = '22023', message = 'Only approved returns can be received';
  end if;
  if target_restock is null or jsonb_typeof(target_restock) <> 'array' or jsonb_array_length(target_restock) > 50
     or (note is not null and char_length(note) > 2000) then
    raise exception using errcode = '22023', message = 'Restock lines must be an array';
  end if;
  if jsonb_array_length(target_restock) > 0 and not exists(select 1 from public.commerce_stock_locations where id = target_location and active) then
    raise exception using errcode = '22023', message = 'Active restock location required';
  end if;
  if (select count(distinct value->>'order_item_id') from jsonb_array_elements(target_restock)) <> jsonb_array_length(target_restock) then
    raise exception using errcode = '22023', message = 'Each return line may appear once';
  end if;
  for entry in select value from jsonb_array_elements(target_restock) loop
    if jsonb_typeof(entry) <> 'object' or (entry->>'order_item_id') !~ '^[0-9a-fA-F-]{36}$'
       or jsonb_typeof(entry->'quantity') <> 'number' or (entry->>'quantity') !~ '^[0-9]+$' then
      raise exception using errcode = '22023', message = 'Each restock line needs order_item_id and a whole quantity';
    end if;
    if not exists(select 1 from public.commerce_return_items x join public.commerce_order_items i on i.id = x.order_item_id
        where x.return_id = target_return and x.order_item_id = (entry->>'order_item_id')::uuid
          and (entry->>'quantity')::integer <= x.quantity and ((entry->>'quantity')::integer = 0 or i.variant_id is not null)) then
      raise exception using errcode = '22023', message = 'Restock line exceeds the returned quantity';
    end if;
  end loop;
  perform private.commerce_lock_inventory_levels(array(
    select i.variant_id from public.commerce_return_items x join public.commerce_order_items i on i.id = x.order_item_id
    where x.return_id = target_return and i.variant_id is not null));
  for ri in
    select x.order_item_id, x.quantity, i.variant_id from public.commerce_return_items x
    join public.commerce_order_items i on i.id = x.order_item_id
    where x.return_id = target_return order by i.variant_id
  loop
    select coalesce((value->>'quantity')::integer, 0) into qty from jsonb_array_elements(target_restock)
      where value->>'order_item_id' = ri.order_item_id::text;
    qty := coalesce(qty, 0);
    if qty > 0 then
      update public.commerce_return_items set restocked_quantity = qty
        where return_id = target_return and order_item_id = ri.order_item_id;
      insert into public.commerce_inventory_movements(variant_id, location_id, quantity_delta, reason, reference_type,
        reference_id, actor_user_id, note, resulting_on_hand)
      values (ri.variant_id, target_location, qty, 'return_restock', 'return', target_return, actor,
        nullif(btrim(coalesce(note, '')), ''), 0);
      restocked := restocked + qty;
    end if;
  end loop;
  select coalesce(sum(quantity), 0) into returned from public.commerce_return_items where return_id = target_return;
  disposition_value := case when restocked = 0 then 'not_restocked' when restocked = returned then 'restocked' else 'partially_restocked' end;
  update public.commerce_returns set status = 'received', received_at = now(),
    received_location_id = case when restocked > 0 then target_location end, disposition = disposition_value
    where id = target_return;
  insert into public.commerce_audit_events(actor_user_id, action, resource_type, resource_id, metadata)
    values (actor, 'return.received', 'return', target_return::text,
      jsonb_build_object('order_id', ret.order_id, 'restocked_units', restocked, 'returned_units', returned,
        'location_id', case when restocked > 0 then target_location end, 'disposition', disposition_value));
  return jsonb_build_object('status', 'received', 'restocked_units', restocked, 'disposition', disposition_value);
end;
$$;

revoke all on function public.commerce_transition_fulfillment(uuid,text,text,text,text,text,text) from public, anon, authenticated, service_role;
revoke all on function public.commerce_request_return(uuid,jsonb,text,uuid) from public, anon, authenticated, service_role;
revoke all on function public.commerce_transition_return(uuid,text,text,text) from public, anon, authenticated, service_role;
revoke all on function public.commerce_receive_return(uuid,text,uuid,jsonb,text) from public, anon, authenticated, service_role;
grant execute on function public.commerce_transition_fulfillment(uuid,text,text,text,text,text,text) to authenticated;
grant execute on function public.commerce_request_return(uuid,jsonb,text,uuid) to authenticated;
grant execute on function public.commerce_transition_return(uuid,text,text,text) to authenticated;
grant execute on function public.commerce_receive_return(uuid,text,uuid,jsonb,text) to authenticated;
