insert into public.commerce_orders (
  email, billing_address, shipping_address, subtotal_amount, total_amount, currency, status,
  checkout_attempt_id, checkout_fingerprint
) values (
  'race-' || :'worker' || '@example.invalid', '{}'::jsonb, '{}'::jsonb, 1000, 1000, 'EUR', 'pending_payment',
  'c0ffee00-0000-4000-8000-000000000001', repeat('a', 64)
)
on conflict (checkout_attempt_id) where checkout_attempt_id is not null do nothing;
