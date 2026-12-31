-- (b) The paid event and a full refund event for one payment race across eight
-- sessions (odd workers deliver paid, even workers deliver the refund). A refund that
-- wins the race must stay retryable; once Stripe redelivers it, the end state is the
-- same for every interleaving: captured, then fully refunded, unstarted fulfillment
-- cancelled, one refund row keyed by the Stripe refund id.
insert into public.commerce_orders (id, email, billing_address, shipping_address, subtotal_amount, total_amount, currency, status)
values ('c0ffee00-b000-4000-8000-000000000001', 'race-paid-refund@example.invalid', '{}', '{}', 4000, 4000, 'USD', 'pending_payment');

insert into public.commerce_payments (id, order_id, provider, provider_checkout_session_id, amount, currency, status, verified)
values ('c0ffee00-b000-4000-8000-000000000002', 'c0ffee00-b000-4000-8000-000000000001', 'stripe', 'cs_conc_b', 4000, 'USD', 'pending', false);
