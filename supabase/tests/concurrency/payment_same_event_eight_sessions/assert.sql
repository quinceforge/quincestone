do $$
declare
  v_ledger public.commerce_stripe_events%rowtype;
  v_count integer;
  v_status text;
begin
  select count(*) into v_count from public.commerce_stripe_events where event_id = 'evt_conc_a_paid';
  if v_count <> 1 then raise exception 'expected one ledger row, found %', v_count; end if;
  select * into v_ledger from public.commerce_stripe_events where event_id = 'evt_conc_a_paid';
  if v_ledger.processing_state <> 'processed' or v_ledger.attempts <> 1 then
    raise exception 'expected processed with one attempt, got % / %', v_ledger.processing_state, v_ledger.attempts;
  end if;

  select count(*) into v_count from public.commerce_fulfillments where order_id = 'c0ffee00-a000-4000-8000-000000000001';
  if v_count <> 1 then raise exception 'expected one fulfillment, found %', v_count; end if;
  select status into v_status from public.commerce_payments where id = 'c0ffee00-a000-4000-8000-000000000002';
  if v_status <> 'succeeded' then raise exception 'payment status %', v_status; end if;
  select status into v_status from public.commerce_orders where id = 'c0ffee00-a000-4000-8000-000000000001';
  if v_status <> 'fulfillment_required' then raise exception 'order status %', v_status; end if;
  select count(*) into v_count from public.commerce_payment_reviews where provider_event_id = 'evt_conc_a_paid';
  if v_count <> 0 then raise exception 'unexpected review records: %', v_count; end if;
end $$;
