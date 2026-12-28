begin;
set local role service_role;
select public.process_stripe_webhook_event(case when :worker % 2 = 1 then '{
  "id": "evt_conc_c_r1", "object": "event", "type": "refund.created", "created": 1796300060,
  "livemode": false, "pending_webhooks": 1,
  "data": {"object": {"id": "re_conc_c1", "object": "refund", "payment_intent": "pi_conc_c",
    "amount": 6000, "currency": "usd", "status": "succeeded"}}
}'::jsonb else '{
  "id": "evt_conc_c_r2", "object": "event", "type": "refund.created", "created": 1796300061,
  "livemode": false, "pending_webhooks": 1,
  "data": {"object": {"id": "re_conc_c2", "object": "refund", "payment_intent": "pi_conc_c",
    "amount": 6000, "currency": "usd", "status": "succeeded"}}
}'::jsonb end);
select pg_sleep(0.2);
commit;
