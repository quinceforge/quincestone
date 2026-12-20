do $$
declare holds int; lvl_reserved int; lvl_on_hand int; ledger int;
begin
  select count(*) into holds from public.commerce_inventory_reservations
    where variant_id = 'c8200000-0000-4000-8000-000000000001' and status = 'active';
  select l.reserved, l.on_hand into lvl_reserved, lvl_on_hand from public.commerce_inventory_levels l
    where l.variant_id = 'c8200000-0000-4000-8000-000000000001';
  select sum(quantity_delta) into ledger from public.commerce_inventory_movements
    where variant_id = 'c8200000-0000-4000-8000-000000000001';
  if holds <> 3 then raise exception 'expected exactly 3 reservations, found %', holds; end if;
  if lvl_reserved <> 3 or lvl_on_hand <> 3 or ledger <> 3 then
    raise exception 'expected on_hand 3, reserved 3, ledger 3; found %, %, %', lvl_on_hand, lvl_reserved, ledger;
  end if;
  if exists(select 1 from public.commerce_inventory_levels where on_hand < 0 or reserved < 0 or reserved > on_hand)
     or (select available from public.commerce_inventory where variant_id = 'c8200000-0000-4000-8000-000000000001') <> 0 then
    raise exception 'negative or oversold stock';
  end if;
  if (select count(distinct order_id) from public.commerce_inventory_reservations
      where variant_id = 'c8200000-0000-4000-8000-000000000001') <> 3 then
    raise exception 'an order holds more than one unit';
  end if;
end $$;
