-- Each worker delivers its own event id for the same dispute as the real service_role.
begin;
set local role service_role;
select public.process_stripe_webhook_event(jsonb_build_object(
  'id', 'evt_conc_d_' || :'worker', 'object', 'event',
  'type', case when :'worker'::int % 2 = 0 then 'charge.dispute.updated' else 'charge.dispute.created' end,
  'created', 1796200000 + :'worker'::int, 'livemode', false, 'pending_webhooks', 1,
  'data', jsonb_build_object('object', jsonb_build_object(
    'id', 'dp_conc_d', 'object', 'dispute', 'payment_intent', 'pi_conc_d', 'charge', 'ch_conc_d',
    'amount', 2500, 'currency', 'usd', 'status', 'needs_response', 'reason', 'product_not_received'))));
select pg_sleep(0.3);
commit;
