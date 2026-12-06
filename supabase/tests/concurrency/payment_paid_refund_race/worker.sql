begin;
set local role service_role;
select public.process_stripe_webhook_event(case when :worker % 2 = 1 then '{
  "id": "evt_conc_b_paid", "object": "event", "type": "checkout.session.completed", "created": 1796200000,
  "livemode": false, "pending_webhooks": 1,
  "data": {"object": {"id": "cs_conc_b", "object": "checkout.session", "payment_status": "paid",
    "amount_total": 4000, "currency": "usd", "payment_intent": "pi_conc_b",
    "client_reference_id": "c0ffee00-b000-4000-8000-000000000001",
    "metadata": {"order_id": "c0ffee00-b000-4000-8000-000000000001"}}}
}'::jsonb else '{
  "id": "evt_conc_b_refund", "object": "event", "type": "refund.created", "created": 1796200060,
  "livemode": false, "pending_webhooks": 1,
  "data": {"object": {"id": "re_conc_b", "object": "refund", "payment_intent": "pi_conc_b",
    "amount": 4000, "currency": "usd", "status": "succeeded"}}
}'::jsonb end);
select pg_sleep(0.2);
commit;
