-- Keep individual relationship writes separate from identity and commercial authority.
-- Both Account and the existing Business OS account route use these same tables.
-- Existing trusted service-role grants are intentionally unchanged.

-- Bootstrap email must match the authenticated person's provider record, not an
-- arbitrary value supplied to PostgREST. Never grant access to auth.users.
create or replace function private.commerce_customer_email_matches(identity_email text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = (select auth.uid())
      and u.email is not distinct from identity_email
  );
$$;
revoke all on function private.commerce_customer_email_matches(text) from public, anon, authenticated;
grant execute on function private.commerce_customer_email_matches(text) to authenticated;

drop policy if exists commerce_customer_self_insert on public.commerce_customers;
create policy commerce_customer_self_insert on public.commerce_customers
for insert to authenticated
with check (
  auth_user_id = (select auth.uid())
  and status = 'active'
  and private.commerce_customer_email_matches(email)
);

drop policy if exists commerce_customer_self_update on public.commerce_customers;
create policy commerce_customer_self_update on public.commerce_customers
for update to authenticated
using (auth_user_id = (select auth.uid()) and status = 'active')
with check (auth_user_id = (select auth.uid()) and status = 'active');

-- Revoke table privileges before issuing narrower column grants. Row ownership
-- alone cannot protect status, identifiers, email or timestamps from self-update.
revoke all on table public.commerce_customers from public, anon, authenticated;
grant select on table public.commerce_customers to authenticated;
grant insert (auth_user_id, email, name) on public.commerce_customers to authenticated;
grant update (name, phone) on public.commerce_customers to authenticated;

-- Returns are read-only in the implemented customer journeys. A customer-supplied
-- customer_id must never be enough to associate a return with someone else's order.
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

-- Existing Admin reads use the separately authorized service-role client.
-- Return requests and privileged transitions need governed commands, not client DML.
revoke all on table public.commerce_returns, public.commerce_return_items from public, anon, authenticated;
grant select (id, order_id, customer_id, status, reason, created_at, updated_at)
  on public.commerce_returns to authenticated;
grant select on public.commerce_return_items to authenticated;

-- Existing rows are deliberately not rewritten. Before release, reconcile any
-- mismatched return/order/customer or return item/order links and previously
-- tampered customer status/email from trusted evidence, with separate approval.
