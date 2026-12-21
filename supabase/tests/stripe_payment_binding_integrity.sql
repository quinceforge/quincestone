-- Regression contract for write-once Stripe identity, using synthetic orders only.
\set ON_ERROR_STOP on
begin;

create function pg_temp.binding_event(p_id text, p_type text, p_object jsonb)
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', p_id, 'type', p_type, 'created', 1796500000,
    'livemode', false, 'data', jsonb_build_object('object', p_object));
$$;

create function pg_temp.binding_session(p_order uuid, p_attempt uuid, p_session text, p_intent text, p_amount int)
returns jsonb language sql immutable as $$
  select jsonb_build_object('object', 'checkout.session', 'mode', 'payment', 'id', p_session, 'payment_status', 'paid',
    'amount_total', p_amount, 'currency', 'usd', 'payment_intent', p_intent,
    'client_reference_id', p_order, 'metadata', jsonb_build_object('order_id', p_order, 'checkout_attempt_id', p_attempt));
$$;

create function pg_temp.binding_failure(p_order uuid, p_attempt uuid, p_intent text, p_amount int)
returns jsonb language sql immutable as $$
  select jsonb_build_object('object', 'payment_intent', 'id', p_intent, 'amount', p_amount, 'currency', 'usd',
    'metadata', jsonb_build_object('order_id', p_order, 'checkout_attempt_id', p_attempt));
$$;

insert into public.commerce_orders(id, email, billing_address, shipping_address, subtotal_amount, total_amount, currency,
  status, checkout_attempt_id, checkout_fingerprint)
select ('b17d0000-0000-4000-8000-00000000000' || n)::uuid, 'binding-' || n || '@example.invalid', '{}', '{}',
  5000, 5000, 'USD', case when n = 4 then 'cancelled' else 'pending_payment' end,
  ('b17d0000-2222-4000-8000-00000000000' || n)::uuid, repeat('a', 64)
from generate_series(1, 5) n;

insert into public.commerce_payments(id, order_id, provider, provider_checkout_session_id, provider_payment_intent_id,
  amount, currency, status, verified)
select ('b17d0000-1111-4000-8000-00000000000' || n)::uuid, ('b17d0000-0000-4000-8000-00000000000' || n)::uuid, 'stripe',
  case when n in (2, 3) then 'cs_binding_' || n end,
  case when n = 2 then 'pi_binding_2' end,
  case when n = 5 then 4000 else 5000 end, 'USD', case when n = 4 then 'cancelled' else 'pending' end, false
from generate_series(1, 5) n;

-- All provider-facing helper authority remains private and invoker-only.
do $$
begin
  if exists (select 1 from unnest(array['anon','authenticated','service_role']) r(role_name)
    where has_function_privilege(r.role_name, 'private.commerce_stripe_checkout_paid(text,timestamptz,jsonb)', 'EXECUTE')
       or has_function_privilege(r.role_name, 'private.commerce_stripe_payment_failed(text,timestamptz,jsonb)', 'EXECUTE')) then
    raise exception 'Payment identity helpers are directly callable by an API role';
  end if;
end $$;

set local role service_role;

-- Unknown session/intent must never attach to a real order with invalid money or
-- mismatched identity. Every negative event is terminal review; duplicate replay
-- is a no-op. The legitimate orphan event can still bind and succeed afterward.
do $$
declare
  v_order constant uuid := 'b17d0000-0000-4000-8000-000000000001';
  v_attempt constant uuid := 'b17d0000-2222-4000-8000-000000000001';
  v_payment constant uuid := 'b17d0000-1111-4000-8000-000000000001';
  v_session jsonb := pg_temp.binding_session(v_order, v_attempt, 'cs_binding_1bad', 'pi_binding_1bad', 5000);
  v_before jsonb;
  v_order_before jsonb;
  v_result jsonb;
  v_case record;
  v_ev jsonb;
begin
  select to_jsonb(p) into strict v_before from public.commerce_payments p where id = v_payment;
  select to_jsonb(o) into strict v_order_before from public.commerce_orders o where id = v_order;
  for v_case in select * from (values
    ('amount', jsonb_set(v_session, '{amount_total}', '4999'), 'checkout_amount_mismatch'),
    ('currency', jsonb_set(v_session, '{currency}', '"eur"'), 'checkout_currency_mismatch'),
    ('reference', jsonb_set(v_session, '{client_reference_id}', '"b17d0000-0000-4000-8000-000000000002"'), 'checkout_order_mismatch'),
    ('attempt', jsonb_set(v_session, '{metadata,checkout_attempt_id}', '"b17d0000-2222-4000-8000-000000000002"'), 'checkout_order_mismatch'),
    ('missing_attempt', v_session #- '{metadata,checkout_attempt_id}', 'checkout_order_mismatch'),
    ('missing_reference', v_session - 'client_reference_id', 'checkout_order_mismatch'),
    ('malformed_reference', jsonb_set(v_session, '{client_reference_id}', '1'), 'checkout_order_mismatch'),
    ('missing_intent', v_session - 'payment_intent', 'unprocessable_provider_event'),
    ('bad_mode', jsonb_set(v_session, '{mode}', '"setup"'), 'unprocessable_provider_event'),
    ('missing_mode', v_session - 'mode', 'unprocessable_provider_event')
  ) c(suffix, object, kind) loop
    v_ev := pg_temp.binding_event('evt_binding_bad_' || v_case.suffix, 'checkout.session.completed', v_case.object);
    v_result := public.process_stripe_webhook_event(v_ev);
    if v_result ->> 'state' is distinct from 'review' or (v_result ->> 'reconciled')::boolean is distinct from false
      or (select to_jsonb(p) from public.commerce_payments p where id = v_payment) is distinct from v_before
      or (select to_jsonb(o) from public.commerce_orders o where id = v_order) is distinct from v_order_before
      or exists (select 1 from public.commerce_fulfillments where order_id = v_order)
      or not exists (select 1 from public.commerce_payment_reviews where provider_event_id = 'evt_binding_bad_' || v_case.suffix
        and kind = v_case.kind and payment_id = v_payment) then
      raise exception 'Invalid orphan case % changed binding or failed review: %', v_case.suffix, v_result;
    end if;
    v_result := public.process_stripe_webhook_event(v_ev);
    if (v_result ->> 'duplicate')::boolean is not true or v_result ->> 'state' is distinct from 'review' then
      raise exception 'Invalid orphan replay did not deduplicate: %', v_case.suffix;
    end if;
  end loop;

  v_ev := pg_temp.binding_event('evt_binding_1valid', 'checkout.session.completed',
    pg_temp.binding_session(v_order, v_attempt, 'cs_binding_1', 'pi_binding_1', 5000));
  v_result := public.process_stripe_webhook_event(v_ev);
  if v_result ->> 'state' is distinct from 'processed' or (v_result ->> 'reconciled')::boolean is distinct from true
    or not exists (select 1 from public.commerce_payments where id = v_payment and status = 'succeeded'
      and provider_checkout_session_id = 'cs_binding_1' and provider_payment_intent_id = 'pi_binding_1')
    or (select count(*) from public.commerce_fulfillments where order_id = v_order) <> 1 then
    raise exception 'Valid orphan did not recover: %', v_result;
  end if;
  select to_jsonb(p) into strict v_before from public.commerce_payments p where id = v_payment;
  v_result := public.process_stripe_webhook_event(v_ev);
  if (v_result ->> 'duplicate')::boolean is not true
    or (select to_jsonb(p) from public.commerce_payments p where id = v_payment) is distinct from v_before then
    raise exception 'Valid orphan replay rewrote payment';
  end if;

  -- Different paid delivery IDs are not proof of a new binding. Preserve both
  -- identifiers and the original success/fulfillment when money otherwise matches.
  for v_case in select * from (values
    ('session', pg_temp.binding_session(v_order, v_attempt, 'cs_binding_1other', 'pi_binding_1', 5000)),
    ('intent', pg_temp.binding_session(v_order, v_attempt, 'cs_binding_1', 'pi_binding_1other', 5000))
  ) c(suffix, object) loop
    v_result := public.process_stripe_webhook_event(pg_temp.binding_event('evt_binding_conflict_' || v_case.suffix,
      'checkout.session.completed', v_case.object));
    if v_result ->> 'state' is distinct from 'review'
      or (select to_jsonb(p) from public.commerce_payments p where id = v_payment) is distinct from v_before
      or not exists (select 1 from public.commerce_payment_reviews where provider_event_id = 'evt_binding_conflict_' || v_case.suffix
        and received ->> 'reason' = 'contradictory_provider_binding') then
      raise exception 'Contradictory paid ID not quarantined: %', v_case.suffix;
    end if;
  end loop;
  if (select count(*) from public.commerce_fulfillments where order_id = v_order) <> 1 then
    raise exception 'Contradictory paid IDs changed fulfillment';
  end if;
end $$;

-- Pending prebound identifiers may not be rewritten either; a different order
-- cannot claim an already bound PaymentIntent.
do $$
declare
  v_order constant uuid := 'b17d0000-0000-4000-8000-000000000002';
  v_attempt constant uuid := 'b17d0000-2222-4000-8000-000000000002';
  v_payment constant uuid := 'b17d0000-1111-4000-8000-000000000002';
  v_before jsonb;
  v_result jsonb;
  v_case record;
begin
  select to_jsonb(p) into strict v_before from public.commerce_payments p where id = v_payment;
  for v_case in select * from (values
    ('session', pg_temp.binding_session(v_order, v_attempt, 'cs_binding_2other', 'pi_binding_2', 5000)),
    ('intent', pg_temp.binding_session(v_order, v_attempt, 'cs_binding_2', 'pi_binding_2other', 5000)),
    ('cross_order', pg_temp.binding_session(v_order, v_attempt, 'cs_binding_2', 'pi_binding_1', 5000))
  ) c(suffix, object) loop
    v_result := public.process_stripe_webhook_event(pg_temp.binding_event('evt_binding_pending_' || v_case.suffix,
      'checkout.session.completed', v_case.object));
    if v_result ->> 'state' is distinct from 'review'
      or (select to_jsonb(p) from public.commerce_payments p where id = v_payment) is distinct from v_before then
      raise exception 'Pending prebound payment changed: %', v_case.suffix;
    end if;
  end loop;
  v_result := public.process_stripe_webhook_event(pg_temp.binding_event('evt_binding_2valid', 'checkout.session.completed',
    pg_temp.binding_session(v_order, v_attempt, 'cs_binding_2', 'pi_binding_2', 5000)));
  if v_result ->> 'state' is distinct from 'processed' then raise exception 'Original prebound identity not recoverable: %', v_result; end if;
end $$;

-- Failed intents cannot poison the payment before identity and money match.
-- A valid failed attempt remains retryable, then the original paid session wins.
do $$
declare
  v_order constant uuid := 'b17d0000-0000-4000-8000-000000000003';
  v_attempt constant uuid := 'b17d0000-2222-4000-8000-000000000003';
  v_payment constant uuid := 'b17d0000-1111-4000-8000-000000000003';
  v_intent jsonb := pg_temp.binding_failure(v_order, v_attempt, 'pi_binding_3bad', 5000);
  v_before jsonb;
  v_result jsonb;
  v_case record;
  v_ev jsonb;
begin
  select to_jsonb(p) into strict v_before from public.commerce_payments p where id = v_payment;
  for v_case in select * from (values
    ('amount', jsonb_set(v_intent, '{amount}', '1')),
    ('currency', jsonb_set(v_intent, '{currency}', '"eur"')),
    ('missing_amount', v_intent - 'amount'),
    ('attempt', v_intent #- '{metadata,checkout_attempt_id}'),
    ('object', jsonb_set(v_intent, '{object}', '"checkout.session"'))
  ) c(suffix, object) loop
    v_ev := pg_temp.binding_event('evt_binding_failed_' || v_case.suffix, 'payment_intent.payment_failed', v_case.object);
    v_result := public.process_stripe_webhook_event(v_ev);
    if v_result ->> 'state' is distinct from 'review'
      or (select to_jsonb(p) from public.commerce_payments p where id = v_payment) is distinct from v_before then
      raise exception 'Failed intent poison case % changed payment: %', v_case.suffix, v_result;
    end if;
    v_result := public.process_stripe_webhook_event(v_ev);
    if (v_result ->> 'duplicate')::boolean is not true then raise exception 'Failed intent replay not deduplicated'; end if;
  end loop;
  v_result := public.process_stripe_webhook_event(pg_temp.binding_event('evt_binding_failed_valid', 'payment_intent.payment_failed',
    pg_temp.binding_failure(v_order, v_attempt, 'pi_binding_3', 5000)));
  if v_result ->> 'state' is distinct from 'processed'
    or not exists (select 1 from public.commerce_payments where id = v_payment and status = 'failed'
      and provider_payment_intent_id is null and provider_checkout_session_id = 'cs_binding_3')
    or (select status from public.commerce_orders where id = v_order) is distinct from 'pending_payment' then
    raise exception 'Matching failed intent did not preserve retryable and unbound order: %', v_result;
  end if;
  select to_jsonb(p) into strict v_before from public.commerce_payments p where id = v_payment;
  v_result := public.process_stripe_webhook_event(pg_temp.binding_event('evt_binding_failed_conflict', 'payment_intent.payment_failed',
    pg_temp.binding_failure(v_order, v_attempt, 'pi_binding_3other', 5000)));
  if v_result ->> 'state' is distinct from 'processed'
    or (select to_jsonb(p) from public.commerce_payments p where id = v_payment) is distinct from v_before then
    raise exception 'A second failed intent changed the unbound payment';
  end if;
  v_result := public.process_stripe_webhook_event(pg_temp.binding_event('evt_binding_3paid', 'checkout.session.async_payment_succeeded',
    pg_temp.binding_session(v_order, v_attempt, 'cs_binding_3', 'pi_binding_3paid', 5000)));
  if v_result ->> 'state' is distinct from 'processed'
    or not exists (select 1 from public.commerce_payments where id = v_payment and status = 'succeeded'
      and provider_payment_intent_id = 'pi_binding_3paid' and provider_checkout_session_id = 'cs_binding_3') then
    raise exception 'Valid paid session could not bind its own intent after different failed intents: %', v_result;
  end if;
  select to_jsonb(p) into strict v_before from public.commerce_payments p where id = v_payment;
  v_result := public.process_stripe_webhook_event(pg_temp.binding_event('evt_binding_failed_conflict_after_paid', 'payment_intent.payment_failed',
    pg_temp.binding_failure(v_order, v_attempt, 'pi_binding_3other', 5000)));
  if v_result ->> 'state' is distinct from 'review'
    or (select to_jsonb(p) from public.commerce_payments p where id = v_payment) is distinct from v_before then
    raise exception 'Contradictory failed intent after payment rewrote binding';
  end if;
end $$;

-- A genuinely matching late orphan capture may need a refund even when the
-- order was cancelled. Preserve verified identity without reviving fulfillment.
do $$
declare
  v_order constant uuid := 'b17d0000-0000-4000-8000-000000000004';
  v_attempt constant uuid := 'b17d0000-2222-4000-8000-000000000004';
  v_payment constant uuid := 'b17d0000-1111-4000-8000-000000000004';
  v_result jsonb;
begin
  v_result := public.process_stripe_webhook_event(pg_temp.binding_event('evt_binding_late_orphan', 'checkout.session.completed',
    pg_temp.binding_session(v_order, v_attempt, 'cs_binding_4', 'pi_binding_4', 5000)));
  if v_result ->> 'state' is distinct from 'review'
    or not exists (select 1 from public.commerce_payments where id = v_payment and status = 'cancelled'
      and provider_checkout_session_id = 'cs_binding_4' and provider_payment_intent_id = 'pi_binding_4') then
    raise exception 'Matching closed orphan was not reviewable/refundable: %', v_result;
  end if;
  v_result := public.process_stripe_webhook_event(pg_temp.binding_event('evt_binding_late_refund', 'refund.created',
    jsonb_build_object('id', 're_binding_4', 'object', 'refund', 'payment_intent', 'pi_binding_4',
      'amount', 5000, 'currency', 'usd', 'status', 'succeeded')));
  if v_result ->> 'state' is distinct from 'processed'
    or not exists (select 1 from public.commerce_refunds where payment_id = v_payment and provider_refund_id = 're_binding_4' and status = 'succeeded')
    or (select status from public.commerce_orders where id = v_order) is distinct from 'cancelled'
    or exists (select 1 from public.commerce_fulfillments where order_id = v_order) then
    raise exception 'Refund of matching closed orphan changed closed order or was lost: %', v_result;
  end if;
end $$;

-- The recorded order and payment must agree, not merely the payment amount.
do $$
declare
  v_result jsonb;
begin
  v_result := public.process_stripe_webhook_event(pg_temp.binding_event('evt_binding_order_drift', 'checkout.session.completed',
    pg_temp.binding_session('b17d0000-0000-4000-8000-000000000005', 'b17d0000-2222-4000-8000-000000000005',
      'cs_binding_5','pi_binding_5', 4000)));
  if v_result ->> 'state' is distinct from 'review'
    or exists (select 1 from public.commerce_payments where id = 'b17d0000-1111-4000-8000-000000000005'
      and (provider_checkout_session_id is not null or provider_payment_intent_id is not null or status <> 'pending')) then
    raise exception 'Order/payment drift created a binding: %', v_result;
  end if;
end $$;
reset role;

rollback;
\echo stripe_payment_binding_integrity: ok
