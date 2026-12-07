do $$
declare
  v_count integer;
  v_hold text;
begin
  select count(*) into v_count from public.commerce_stripe_events
  where event_id like 'evt_conc_d_%' and processing_state in ('processed', 'review') and attempts = 1;
  if v_count <> 8 then raise exception 'expected eight terminal ledger rows with one attempt, found %', v_count; end if;
  select count(*) into v_count from public.commerce_disputes where provider_dispute_id = 'dp_conc_d';
  if v_count <> 1 then raise exception 'expected one dispute row, found %', v_count; end if;
  select count(*) into v_count from public.commerce_payment_reviews where provider_dispute_id = 'dp_conc_d' and kind = 'dispute_opened';
  if v_count <> 1 then raise exception 'expected one dispute_opened review, found %', v_count; end if;
  select hold_reason into v_hold from public.commerce_fulfillments where id = 'c0ffee00-d000-4000-8000-000000000003';
  if v_hold is distinct from 'provider_dispute' then raise exception 'fulfillment not held: %', v_hold; end if;
end $$;
