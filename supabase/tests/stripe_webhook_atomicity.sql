-- Run with psql against a disposable database AFTER all migrations are applied:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/stripe_webhook_atomicity.sql
-- All fixtures are rolled back. Never point this at production.
begin;

do $$
declare
  v_order_id uuid := '8d8e7f10-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_payment_id uuid := '8d8e7f10-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  v_bad_order_id uuid := '8d8e7f10-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
  v_bad_payment_id uuid := '8d8e7f10-aaaa-4aaa-8aaa-aaaaaaaaaaa4';
  v_result jsonb;
  v_status text;
  v_count integer;
  v_invalid jsonb;
  v_invalid_index integer := 0;
  v_now bigint := extract(epoch from now())::bigint;
begin
  insert into public.commerce_orders (
    id, email, billing_address, shipping_address,
    subtotal_amount, total_amount, currency, status
  ) values (
    v_order_id, 'stripe-atomicity-test@example.invalid', '{}'::jsonb, '{}'::jsonb,
    5000, 5000, 'USD', 'pending_payment'
  );

  insert into public.commerce_payments (
    id, order_id, provider, provider_checkout_session_id,
    amount, currency, status, verified
  ) values (
    v_payment_id, v_order_id, 'stripe', 'cs_atomicity_test_1',
    5000, 'USD', 'pending', false
  );

  -- A failed card attempt should be recorded but must not cancel an open Checkout Session.
  v_result := public.process_stripe_webhook_event(jsonb_build_object(
    'id', 'evt_atomicity_test_failure',
    'type', 'payment_intent.payment_failed',
    'created', v_now,
    'data', jsonb_build_object('object', jsonb_build_object(
      'id', 'pi_atomicity_test_1',
      'metadata', jsonb_build_object('order_id', v_order_id::text)
    ))
  ));

  select status into v_status from public.commerce_payments where id = v_payment_id;
  if v_status <> 'failed' then raise exception 'Expected failed payment attempt, got %', v_status; end if;
  select status into v_status from public.commerce_orders where id = v_order_id;
  if v_status <> 'pending_payment' then raise exception 'Failed payment attempt cancelled retryable order: %', v_status; end if;

  -- An asynchronous Checkout success event must be able to complete that same order.
  v_result := public.process_stripe_webhook_event(jsonb_build_object(
    'id', 'evt_atomicity_test_async_success',
    'type', 'checkout.session.async_payment_succeeded',
    'created', v_now + 1,
    'data', jsonb_build_object('object', jsonb_build_object(
      'id', 'cs_atomicity_test_1',
      'payment_status', 'paid',
      'amount_total', 5000,
      'currency', 'usd',
      'payment_intent', 'pi_atomicity_test_1',
      'metadata', jsonb_build_object('order_id', v_order_id::text)
    ))
  ));

  if coalesce(v_result ->> 'received', 'false') <> 'true'
     or coalesce(v_result ->> 'reconciled', 'false') <> 'true' then
    raise exception 'Expected successful async reconciliation, got %', v_result;
  end if;

  select status into v_status from public.commerce_payments where id = v_payment_id;
  if v_status <> 'succeeded' then raise exception 'Expected succeeded payment, got %', v_status; end if;

  select status into v_status from public.commerce_orders where id = v_order_id;
  if v_status <> 'fulfillment_required' then raise exception 'Expected fulfillment_required order, got %', v_status; end if;

  select count(*) into v_count from public.commerce_fulfillments where order_id = v_order_id;
  if v_count <> 1 then raise exception 'Expected exactly one fulfillment, got %', v_count; end if;

  v_result := public.process_stripe_webhook_event(jsonb_build_object(
    'id', 'evt_atomicity_test_async_success',
    'type', 'checkout.session.async_payment_succeeded',
    'created', v_now + 1,
    'data', jsonb_build_object('object', jsonb_build_object(
      'id', 'cs_atomicity_test_1',
      'payment_status', 'paid',
      'amount_total', 5000,
      'currency', 'usd',
      'payment_intent', 'pi_atomicity_test_1',
      'metadata', jsonb_build_object('order_id', v_order_id::text)
    ))
  ));
  if coalesce(v_result ->> 'duplicate', 'false') <> 'true' then
    raise exception 'Expected duplicate event response, got %', v_result;
  end if;

  select count(*) into v_count from public.commerce_fulfillments where order_id = v_order_id;
  if v_count <> 1 then raise exception 'Duplicate delivery created another fulfillment'; end if;

  -- Partial and then full refund events carry cumulative amount_refunded snapshots.
  perform public.process_stripe_webhook_event(jsonb_build_object(
    'id', 'evt_atomicity_test_partial_refund',
    'type', 'charge.refunded',
    'created', v_now + 2,
    'data', jsonb_build_object('object', jsonb_build_object(
      'payment_intent', 'pi_atomicity_test_1',
      'amount', 5000,
      'currency', 'usd',
      'amount_refunded', 2000
    ))
  ));

  select provider_amount_refunded, status into v_count, v_status
  from public.commerce_payments where id = v_payment_id;
  if v_count <> 2000 or v_status <> 'partially_refunded' then
    raise exception 'Partial refund watermark/state incorrect: amount %, status %', v_count, v_status;
  end if;

  perform public.process_stripe_webhook_event(jsonb_build_object(
    'id', 'evt_atomicity_test_full_refund',
    'type', 'charge.refunded',
    'created', v_now + 3,
    'data', jsonb_build_object('object', jsonb_build_object(
      'payment_intent', 'pi_atomicity_test_1',
      'amount', 5000,
      'currency', 'usd',
      'amount_refunded', 5000
    ))
  ));

  select provider_amount_refunded, status into v_count, v_status
  from public.commerce_payments where id = v_payment_id;
  if v_count <> 5000 or v_status <> 'refunded' then
    raise exception 'Full refund watermark/state incorrect: amount %, status %', v_count, v_status;
  end if;

  select status into v_status from public.commerce_orders where id = v_order_id;
  if v_status <> 'refunded' then raise exception 'Expected refunded order, got %', v_status; end if;

  select coalesce(sum(amount), 0) into v_count
  from public.commerce_refunds where payment_id = v_payment_id and status = 'succeeded';
  if v_count <> 5000 then raise exception 'Expected refund deltas to total 5000, got %', v_count; end if;

  insert into public.commerce_orders (
    id, email, billing_address, shipping_address,
    subtotal_amount, total_amount, currency, status
  ) values (
    v_bad_order_id, 'stripe-atomicity-rollback@example.invalid', '{}'::jsonb, '{}'::jsonb,
    1000, 1000, 'USD', 'pending_payment'
  );

  insert into public.commerce_payments (
    id, order_id, provider, provider_checkout_session_id,
    amount, currency, status, verified
  ) values (
    v_bad_payment_id, v_bad_order_id, 'stripe', 'cs_atomicity_test_bad',
    1000, 'USD', 'pending', false
  );

  begin
    perform public.process_stripe_webhook_event(jsonb_build_object(
      'id', 'evt_atomicity_test_rollback',
      'type', 'checkout.session.completed',
      'created', extract(epoch from now())::bigint,
      'data', jsonb_build_object('object', jsonb_build_object(
        'id', 'cs_atomicity_test_bad',
        'payment_status', 'paid',
        'amount_total', 2000,
        'currency', 'usd',
        'metadata', jsonb_build_object('order_id', v_bad_order_id::text)
      ))
    ));
    raise exception 'Expected amount mismatch to abort the transaction';
  exception when check_violation then
    null;
  end;

  select count(*) into v_count from public.commerce_stripe_events
  where event_id = 'evt_atomicity_test_rollback';
  if v_count <> 0 then
    raise exception 'Failed reconciliation left an event-ledger claim behind';
  end if;

  select status into v_status from public.commerce_payments where id = v_bad_payment_id;
  if v_status <> 'pending' then
    raise exception 'Failed reconciliation changed payment status to %', v_status;
  end if;

  -- Required fields must be present, non-null and exactly equal recorded money.
  for v_invalid in select value from jsonb_array_elements(
    '[{"currency":"usd"}, {"amount_total":1000}, {"amount_total":null,"currency":"usd"}, {"amount_total":1000,"currency":null}, {"amount_total":1000,"currency":"eur"}, {"amount_total":"1000","currency":"usd"}]'::jsonb
  ) loop
    v_invalid_index := v_invalid_index + 1;
    begin
      perform public.process_stripe_webhook_event(jsonb_build_object(
        'id', 'evt_atomicity_missing_money_' || v_invalid_index,
        'type', 'checkout.session.completed',
        'created', v_now + 5,
        'data', jsonb_build_object('object', jsonb_build_object(
          'id', 'cs_atomicity_test_bad', 'payment_status', 'paid',
          'metadata', jsonb_build_object('order_id', v_bad_order_id::text)
        ) || v_invalid)
      ));
      raise exception 'Expected required money validation failure: %', v_invalid;
    exception when check_violation then null;
    end;
  end loop;
  select count(*) into v_count from public.commerce_stripe_events
    where event_id like 'evt_atomicity_missing_money_%';
  if v_count <> 0 then raise exception 'Invalid money committed event claims'; end if;
  select status into v_status from public.commerce_payments where id = v_bad_payment_id;
  if v_status <> 'pending' then raise exception 'Invalid money changed payment'; end if;

  -- A paid provider session for a cancelled order must produce review evidence,
  -- without reviving the order or creating fulfillment.
  update public.commerce_orders set status = 'cancelled' where id = v_bad_order_id;
  v_result := public.process_stripe_webhook_event(jsonb_build_object(
    'id', 'evt_atomicity_paid_cancelled', 'type', 'checkout.session.completed',
    'created', v_now + 6,
    'data', jsonb_build_object('object', jsonb_build_object(
      'id', 'cs_atomicity_test_bad', 'payment_status', 'paid',
      'amount_total', 1000, 'currency', 'usd',
      'metadata', jsonb_build_object('order_id', v_bad_order_id::text)
    ))
  ));
  if v_result ->> 'review' is distinct from 'true'
    or v_result ->> 'reconciled' is distinct from 'false' then
    raise exception 'Expected manual review for cancelled order: %', v_result;
  end if;
  select status into v_status from public.commerce_orders where id = v_bad_order_id;
  if v_status <> 'cancelled' then raise exception 'Cancelled order revived'; end if;
  select count(*) into v_count from public.commerce_fulfillments where order_id = v_bad_order_id;
  if v_count <> 0 then raise exception 'Cancelled order created fulfillment'; end if;
  select count(*) into v_count from public.commerce_audit_events
    where action = 'payment.not_payable' and resource_id = v_bad_order_id::text
      and metadata ->> 'event_id' = 'evt_atomicity_paid_cancelled';
  if v_count <> 1 then raise exception 'Missing terminal payment review evidence'; end if;

  -- An unrelated currency or gross charge amount cannot be used to calculate refunds.
  for v_invalid in select value from jsonb_array_elements(
    '[{"amount":5000,"amount_refunded":1000,"currency":"eur"}, {"amount":4000,"amount_refunded":1000,"currency":"usd"}, {"amount":5000,"amount_refunded":1000}]'::jsonb
  ) loop
    v_invalid_index := v_invalid_index + 1;
    begin
      perform public.process_stripe_webhook_event(jsonb_build_object(
        'id', 'evt_atomicity_refund_invalid_' || v_invalid_index,
        'type', 'charge.refunded', 'created', v_now + 7,
        'data', jsonb_build_object('object', jsonb_build_object(
          'payment_intent', 'pi_atomicity_test_1'
        ) || v_invalid)
      ));
      raise exception 'Expected refund money validation failure: %', v_invalid;
    exception when check_violation then null;
    end;
  end loop;
  select count(*) into v_count from public.commerce_stripe_events
    where event_id like 'evt_atomicity_refund_invalid_%';
  if v_count <> 0 then raise exception 'Invalid refund committed event claims'; end if;

  -- A refund may be delivered before the Checkout success event has persisted
  -- the PaymentIntent ID. It must remain retryable, not be silently acknowledged.
  begin
    perform public.process_stripe_webhook_event(jsonb_build_object(
      'id', 'evt_atomicity_test_unmatched_refund',
      'type', 'charge.refunded',
      'created', v_now + 4,
      'data', jsonb_build_object('object', jsonb_build_object(
        'payment_intent', 'pi_atomicity_test_not_yet_linked',
        'amount', 5000,
        'currency', 'usd',
        'amount_refunded', 1000
      ))
    ));
    raise exception 'Expected unmatched refund to remain retryable';
  exception when no_data_found then
    null;
  end;

  select count(*) into v_count from public.commerce_stripe_events
  where event_id = 'evt_atomicity_test_unmatched_refund';
  if v_count <> 0 then
    raise exception 'Unmatched refund left a committed event claim';
  end if;
end;
$$;

rollback;
