-- Dev's original catalog command has no direct API grant.
revoke all on function public.commerce_publish_product(uuid) from public, anon, authenticated, service_role;
revoke all on function private.commerce_touch_updated_at() from public, anon, authenticated, service_role;
revoke all on function private.commerce_block_unready_publish() from public, anon, authenticated, service_role;
revoke delete on public.commerce_customers from authenticated;
revoke insert, update, delete on public.commerce_orders, public.commerce_order_items,
  public.commerce_returns, public.commerce_return_items, public.commerce_fulfillments from authenticated;
