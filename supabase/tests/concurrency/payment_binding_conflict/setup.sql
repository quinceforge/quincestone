-- Two otherwise matching but contradictory provider sessions race on one orphan.
insert into public.commerce_orders (id, email, billing_address, shipping_address, subtotal_amount,
  total_amount, currency, status, checkout_attempt_id, checkout_fingerprint)
values ('b17dfeed-0000-4000-8000-000000000001', 'binding-race@example.invalid', '{}', '{}',
  2500, 2500, 'USD', 'pending_payment', 'b17dfeed-2222-4000-8000-000000000001', repeat('b',64));
insert into public.commerce_payments (id, order_id, provider, amount, currency, status)
values ('b17dfeed-1111-4000-8000-000000000001', 'b17dfeed-0000-4000-8000-000000000001', 'stripe', 2500, 'USD', 'pending');
