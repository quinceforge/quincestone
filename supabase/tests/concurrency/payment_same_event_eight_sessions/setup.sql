-- (a) Eight sessions deliver the same Stripe checkout event at once. The ledger row
-- claim must leave exactly one effect: one payment transition, one order transition,
-- one fulfillment, one processed ledger row with one attempt.
insert into public.commerce_orders (id, email, billing_address, shipping_address, subtotal_amount, total_amount, currency, status)
values ('c0ffee00-a000-4000-8000-000000000001', 'race-same-event@example.invalid', '{}', '{}', 2500, 2500, 'USD', 'pending_payment');

insert into public.commerce_payments (id, order_id, provider, provider_checkout_session_id, amount, currency, status, verified)
values ('c0ffee00-a000-4000-8000-000000000002', 'c0ffee00-a000-4000-8000-000000000001', 'stripe', 'cs_conc_a', 2500, 'USD', 'pending', false);
