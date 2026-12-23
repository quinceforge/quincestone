begin;
set local role service_role;
select public.process_stripe_webhook_event(jsonb_build_object('id', 'evt_binding_race_' || (:worker % 2),
  'type', 'checkout.session.completed', 'created', 1796500000, 'livemode', false,
  'data', jsonb_build_object('object', jsonb_build_object(
    'object','checkout.session','mode','payment','id','cs_binding_race_' || (:worker % 2),
    'payment_intent','pi_binding_race_' || (:worker % 2),'payment_status','paid','amount_total',2500,'currency','usd',
    'client_reference_id','b17dfeed-0000-4000-8000-000000000001',
    'metadata',jsonb_build_object('order_id','b17dfeed-0000-4000-8000-000000000001',
      'checkout_attempt_id','b17dfeed-2222-4000-8000-000000000001')))));
select pg_sleep(0.2);
commit;
