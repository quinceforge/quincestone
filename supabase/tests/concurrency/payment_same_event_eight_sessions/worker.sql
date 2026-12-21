-- Every worker delivers the identical event as the real service_role. The open
-- transaction is held briefly so the other deliveries overlap the claim.
begin;
set local role service_role;
select public.process_stripe_webhook_event('{
  "id": "evt_conc_a_paid", "object": "event", "type": "checkout.session.completed", "created": 1796100000,
  "livemode": false, "pending_webhooks": 1,
  "data": {"object": {"id": "cs_conc_a", "object": "checkout.session", "payment_status": "paid",
    "amount_total": 2500, "currency": "usd", "payment_intent": "pi_conc_a",
    "client_reference_id": "c0ffee00-a000-4000-8000-000000000001",
    "metadata": {"order_id": "c0ffee00-a000-4000-8000-000000000001"}}}
}'::jsonb);
select pg_sleep(0.3);
commit;
