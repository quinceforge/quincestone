-- Stripe redelivers an event that answered 5xx. Redeliver the refund once (a duplicate
-- if a worker already applied it), then check the interleaving-independent end state.
select public.process_stripe_webhook_event('{
  "id": "evt_conc_b_refund", "object": "event", "type": "refund.created", "created": 1796200060,
  "livemode": false, "pending_webhooks": 1,
  "data": {"object": {"id": "re_conc_b", "object": "refund", "payment_intent": "pi_conc_b",
    "amount": 4000, "currency": "usd", "status": "succeeded"}}
}'::jsonb);

do $$
declare
  v_count integer;
  v_sum integer;
  v_status text;
  v_refunded integer;
begin
  select count(*) into v_count from public.commerce_stripe_events
  where event_id in ('evt_conc_b_paid', 'evt_conc_b_refund') and processing_state = 'processed';
  if v_count <> 2 then raise exception 'expected both events processed, found %', v_count; end if;
  if (select attempts from public.commerce_stripe_events where event_id = 'evt_conc_b_paid') <> 1 then
    raise exception 'paid event applied more than once';
  end if;

  select status, provider_amount_refunded into v_status, v_refunded
  from public.commerce_payments where id = 'c0ffee00-b000-4000-8000-000000000002';
  if v_status <> 'refunded' or v_refunded <> 4000 then raise exception 'payment % / %', v_status, v_refunded; end if;

  select count(*), coalesce(sum(amount), 0) into v_count, v_sum from public.commerce_refunds
  where payment_id = 'c0ffee00-b000-4000-8000-000000000002';
  if v_count <> 1 or v_sum <> 4000 then raise exception 'refund rows % / %', v_count, v_sum; end if;
  if not exists (select 1 from public.commerce_refunds where provider_refund_id = 're_conc_b') then
    raise exception 'refund not keyed by Stripe refund id';
  end if;

  select status into v_status from public.commerce_orders where id = 'c0ffee00-b000-4000-8000-000000000001';
  if v_status <> 'refunded' then raise exception 'order status %', v_status; end if;
  select count(*) into v_count from public.commerce_fulfillments where order_id = 'c0ffee00-b000-4000-8000-000000000001';
  if v_count <> 1 then raise exception 'expected one fulfillment, found %', v_count; end if;
  select status into v_status from public.commerce_fulfillments where order_id = 'c0ffee00-b000-4000-8000-000000000001';
  if v_status <> 'cancelled' then raise exception 'fulfillment status %', v_status; end if;
  select count(*) into v_count from public.commerce_payment_reviews where payment_id = 'c0ffee00-b000-4000-8000-000000000002';
  if v_count <> 0 then raise exception 'unexpected review records: %', v_count; end if;
end $$;
