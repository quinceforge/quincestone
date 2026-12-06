do $$
declare
  v_count integer;
  v_sum integer;
  v_status text;
  v_refunded integer;
begin
  select count(*), coalesce(sum(amount), 0) into v_count, v_sum from public.commerce_refunds
  where payment_id = 'c0ffee00-c000-4000-8000-000000000002' and status in ('pending', 'succeeded');
  if v_count <> 1 or v_sum <> 6000 then raise exception 'expected one 6000 refund, found % rows totalling %', v_count, v_sum; end if;

  select count(*) into v_count from public.commerce_payment_reviews
  where payment_id = 'c0ffee00-c000-4000-8000-000000000002' and kind = 'refund_exceeds_capture';
  if v_count <> 1 then raise exception 'expected one refund_exceeds_capture review, found %', v_count; end if;

  select count(*) into v_count from public.commerce_stripe_events
  where event_id in ('evt_conc_c_r1', 'evt_conc_c_r2') and attempts = 1;
  if v_count <> 2 then raise exception 'each refund event must be applied exactly once'; end if;
  select count(*) into v_count from public.commerce_stripe_events
  where event_id in ('evt_conc_c_r1', 'evt_conc_c_r2') and processing_state = 'processed';
  if v_count <> 1 then raise exception 'expected one processed refund event, found %', v_count; end if;

  select status, provider_amount_refunded into v_status, v_refunded
  from public.commerce_payments where id = 'c0ffee00-c000-4000-8000-000000000002';
  if v_status <> 'partially_refunded' or v_refunded <> 6000 then raise exception 'payment % / %', v_status, v_refunded; end if;
  select status into v_status from public.commerce_fulfillments where order_id = 'c0ffee00-c000-4000-8000-000000000001';
  if v_status <> 'required' then raise exception 'partial refund changed fulfillment to %', v_status; end if;
end $$;
