do $$
declare
  v_payment public.commerce_payments%rowtype;
  v_winner text;
begin
  select * into strict v_payment from public.commerce_payments where id = 'b17dfeed-1111-4000-8000-000000000001';
  if v_payment.status <> 'succeeded' or v_payment.provider_checkout_session_id is null
    or v_payment.provider_checkout_session_id not in ('cs_binding_race_0','cs_binding_race_1') then
    raise exception 'Expected exactly one successful provider binding';
  end if;
  v_winner := right(v_payment.provider_checkout_session_id,1);
  if v_payment.provider_payment_intent_id is distinct from 'pi_binding_race_' || v_winner
    or v_payment.provider_event_id is distinct from 'evt_binding_race_' || v_winner
    or (select count(*) from public.commerce_fulfillments where order_id = v_payment.order_id) <> 1
    or (select count(*) from public.commerce_stripe_events where event_id in ('evt_binding_race_0','evt_binding_race_1')
      and processing_state = 'processed' and attempts = 1) <> 1
    or (select count(*) from public.commerce_stripe_events where event_id in ('evt_binding_race_0','evt_binding_race_1')
      and processing_state = 'review' and attempts = 1) <> 1
    or (select count(*) from public.commerce_payment_reviews where provider_event_id in ('evt_binding_race_0','evt_binding_race_1')
      and payment_id = v_payment.id and received ->> 'reason' = 'contradictory_provider_binding') <> 1 then
    raise exception 'Conflicting session redeliveries changed the winner or were not quarantined';
  end if;
end $$;
