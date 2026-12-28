-- (c) Two different refunds of 6000 race against a 10000 capture (odd workers deliver
-- re_conc_c1, even workers re_conc_c2). The payment row lock serializes them: exactly
-- one applies, the other becomes a refund_exceeds_capture review.
insert into public.commerce_orders (id, email, billing_address, shipping_address, subtotal_amount, total_amount, currency, status, paid_at)
values ('c0ffee00-c000-4000-8000-000000000001', 'race-refund-capture@example.invalid', '{}', '{}', 10000, 10000, 'USD', 'fulfillment_required', now());

insert into public.commerce_payments (id, order_id, provider, provider_checkout_session_id, provider_payment_intent_id,
  amount, currency, status, verified, provider_event_created_at)
values ('c0ffee00-c000-4000-8000-000000000002', 'c0ffee00-c000-4000-8000-000000000001', 'stripe', 'cs_conc_c', 'pi_conc_c',
  10000, 'USD', 'succeeded', true, to_timestamp(1796300000));

insert into public.commerce_fulfillments (order_id, source, status)
values ('c0ffee00-c000-4000-8000-000000000001', 'supplier', 'required');
