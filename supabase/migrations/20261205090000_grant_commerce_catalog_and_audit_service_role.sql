-- The public schema defaults opt every API role out of table privileges, and
-- 20260911214202 restored only the checkout/webhook tables. Two trusted server
-- paths still fail with permission denied:
--
-- 1. GET /api/commerce-catalog reads the security_invoker commerce_catalog view
--    with the service role, so the role needs SELECT on the view and on every
--    table it joins. Production currently answers {"error":"Catalog unavailable."}.
-- 2. The Stripe webhook records amount mismatches and orders that can no longer
--    be paid as commerce_audit_events for human review.
--
-- Read-only on catalogue tables; append-only on the audit ledger.
grant select
on table
  public.commerce_catalog,
  public.commerce_product_content,
  public.commerce_product_media
to service_role;

grant select, insert
on table public.commerce_audit_events
to service_role;
