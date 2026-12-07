-- (d) Eight sessions deliver eight different Stripe events for one new dispute at once
-- (Stripe can send created and updated together and in any order). The payment row
-- lock serializes them: one dispute row, one dispute_opened review, one hold.
insert into public.commerce_orders (id, email, billing_address, shipping_address, subtotal_amount, total_amount, currency, status)
values ('c0ffee00-d000-4000-8000-000000000001', 'race-dispute@example.invalid', '{}', '{}', 2500, 2500, 'USD', 'fulfillment_required');

insert into public.commerce_payments (id, order_id, provider, provider_checkout_session_id, provider_payment_intent_id, amount, currency, status, verified)
values ('c0ffee00-d000-4000-8000-000000000002', 'c0ffee00-d000-4000-8000-000000000001', 'stripe', 'cs_conc_d', 'pi_conc_d', 2500, 'USD', 'succeeded', true);

insert into public.commerce_fulfillments (id, order_id, status)
values ('c0ffee00-d000-4000-8000-000000000003', 'c0ffee00-d000-4000-8000-000000000001', 'required');
