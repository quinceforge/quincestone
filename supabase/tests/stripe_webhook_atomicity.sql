-- Payment event reconciliation contract (public.process_stripe_webhook_event).
-- Runs after the full migration history (scripts/db/replay-migrations.sh tests).
-- Every call is made as the real service_role; anon and authenticated are probed with
-- real roles and JWT claims. All fixtures are rolled back. Never point this at production.
--
-- Ported from the PGlite fixture in #144/#158 to the migration-replay harness and to
-- the 20261207011000 semantics: money disagreement is a terminal review, not a retry,
-- and refunds are keyed by Stripe refund id.
\set ON_ERROR_STOP on
begin;

create function pg_temp.evt(p_id text, p_type text, p_created bigint, p_object jsonb)
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', p_id, 'object', 'event', 'type', p_type, 'created', p_created,
    'livemode', false, 'pending_webhooks', 1, 'data', jsonb_build_object('object', p_object));
$$;

create function pg_temp.session(p_id text, p_order uuid, p_amount jsonb, p_currency jsonb, p_intent text)
returns jsonb language sql immutable as $$
  select jsonb_strip_nulls(jsonb_build_object('id', p_id, 'object', 'checkout.session', 'payment_status', 'paid',
    'amount_total', p_amount, 'currency', p_currency, 'payment_intent', p_intent,
    'client_reference_id', p_order, 'metadata', jsonb_build_object('order_id', p_order)));
$$;

create function pg_temp.refund(p_id text, p_intent text, p_amount bigint, p_status text default 'succeeded', p_currency text default 'usd')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', p_id, 'object', 'refund', 'payment_intent', p_intent,
    'amount', p_amount, 'currency', p_currency, 'status', p_status);
$$;

create function pg_temp.deliver(p_event jsonb) returns jsonb language sql as $$
  select public.process_stripe_webhook_event(p_event);
$$;

-- Fixtures: orders 1..9, one pending Stripe payment each. ids 8d8e7f10-...-00000000000N
insert into public.commerce_orders (id, email, billing_address, shipping_address, subtotal_amount, total_amount, currency, status)
select ('8d8e7f10-0000-4000-8000-00000000000' || n)::uuid, 'payments-' || n || '@example.invalid', '{}', '{}',
  amt, amt, 'USD', 'pending_payment'
from (values (1, 5000), (2, 1000), (3, 1000), (4, 3000), (5, 3000), (6, 2000), (7, 4000), (8, 1500), (9, 10000)) v(n, amt);

insert into public.commerce_payments (id, order_id, provider, provider_checkout_session_id, amount, currency, status, verified)
select ('8d8e7f10-1111-4000-8000-00000000000' || n)::uuid, ('8d8e7f10-0000-4000-8000-00000000000' || n)::uuid, 'stripe',
  case when n = 8 then null else 'cs_pay_' || n end, amt, 'USD', 'pending', false
from (values (1, 5000), (2, 1000), (3, 1000), (4, 3000), (5, 3000), (6, 2000), (7, 4000), (8, 1500), (9, 10000)) v(n, amt);

-- A. Authority: only service_role may execute; API roles cannot read the ledger or reviews.
do $$
begin
  if has_function_privilege('anon', 'public.process_stripe_webhook_event(jsonb)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.process_stripe_webhook_event(jsonb)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.process_stripe_webhook_event(jsonb)', 'EXECUTE') then
    raise exception 'process_stripe_webhook_event EXECUTE grants are wrong';
  end if;
  if has_function_privilege('service_role', 'private.commerce_stripe_apply_event(text,text,timestamptz,jsonb)', 'EXECUTE') then
    raise exception 'service_role can bypass the ledger through the private apply function';
  end if;
end $$;

set local role anon;
do $$
begin
  begin
    perform public.process_stripe_webhook_event('{}'::jsonb);
    raise exception 'anon executed the reconciliation RPC';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.commerce_stripe_events;
    raise exception 'anon read the payment event ledger';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- A signed-in customer can read payments only for their owned orders.
insert into auth.users(id) values ('8d8e7f10-4444-4000-8000-000000000001'), ('8d8e7f10-4444-4000-8000-000000000002');
insert into public.commerce_customers(id, auth_user_id, name) values
  ('8d8e7f10-3333-4000-8000-000000000001', '8d8e7f10-4444-4000-8000-000000000001', 'Payment owner fixture'),
  ('8d8e7f10-3333-4000-8000-000000000002', '8d8e7f10-4444-4000-8000-000000000002', 'Other customer fixture');
update public.commerce_orders set customer_id = '8d8e7f10-3333-4000-8000-000000000001'
where id = '8d8e7f10-0000-4000-8000-000000000001';
update public.commerce_orders set customer_id = '8d8e7f10-3333-4000-8000-000000000002'
where id = '8d8e7f10-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub', '8d8e7f10-4444-4000-8000-000000000001', true);
do $$
begin
  if (select array_agg(id) from public.commerce_payments) is distinct from
    array['8d8e7f10-1111-4000-8000-000000000001']::uuid[] then
    raise exception 'Customer payment visibility differs from order ownership';
  end if;
  begin
    update public.commerce_payments set status='succeeded' where id='8d8e7f10-1111-4000-8000-000000000001';
    raise exception 'Customer was granted payment write access';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select set_config('request.jwt.claim.sub', '', true);

-- B. Paid flow, replay and out-of-order failure.
set local role service_role;
do $$
declare
  v_result jsonb;
  v_status text;
  v_count integer;
  v_ledger public.commerce_stripe_events%rowtype;
begin
  -- A failed card attempt is recorded but does not cancel an open Checkout Session.
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_1_failed', 'payment_intent.payment_failed', 1796000000,
    jsonb_build_object('id', 'pi_pay_1', 'object', 'payment_intent', 'amount', 5000, 'currency', 'usd',
      'metadata', jsonb_build_object('order_id', '8d8e7f10-0000-4000-8000-000000000001'))));
  select status into v_status from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000001';
  if v_status <> 'failed' then raise exception 'B1 expected failed payment attempt, got %', v_status; end if;
  if exists (select 1 from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000001'
    and provider_payment_intent_id is not null) then
    raise exception 'B1 failed intent established an unverified provider binding';
  end if;
  select status into v_status from public.commerce_orders where id = '8d8e7f10-0000-4000-8000-000000000001';
  if v_status <> 'pending_payment' then raise exception 'B1 failed attempt cancelled the order: %', v_status; end if;

  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_1_paid', 'checkout.session.async_payment_succeeded', 1796000010,
    pg_temp.session('cs_pay_1', '8d8e7f10-0000-4000-8000-000000000001', '5000', '"usd"', 'pi_pay_1')));
  if v_result ->> 'state' <> 'processed' or (v_result ->> 'reconciled')::boolean is not true then
    raise exception 'B2 expected processed paid event, got %', v_result;
  end if;
  select status into v_status from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000001';
  if v_status <> 'succeeded' then raise exception 'B2 expected succeeded payment, got %', v_status; end if;
  select status into v_status from public.commerce_orders where id = '8d8e7f10-0000-4000-8000-000000000001';
  if v_status <> 'fulfillment_required' then raise exception 'B2 expected fulfillment_required, got %', v_status; end if;
  select count(*) into v_count from public.commerce_fulfillments where order_id = '8d8e7f10-0000-4000-8000-000000000001';
  if v_count <> 1 then raise exception 'B2 expected one fulfillment, got %', v_count; end if;

  select * into v_ledger from public.commerce_stripe_events where event_id = 'evt_pay_1_paid';
  if v_ledger.processing_state <> 'processed' or v_ledger.attempts <> 1 or v_ledger.payload_sha256 !~ '^[0-9a-f]{64}$'
    or v_ledger.order_id <> '8d8e7f10-0000-4000-8000-000000000001' or v_ledger.last_error is not null then
    raise exception 'B2 ledger row incorrect: %', row_to_json(v_ledger);
  end if;

  -- Redelivery (pending_webhooks differs) is a duplicate with no second effect.
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_1_paid', 'checkout.session.async_payment_succeeded', 1796000010,
    pg_temp.session('cs_pay_1', '8d8e7f10-0000-4000-8000-000000000001', '5000', '"usd"', 'pi_pay_1')) || '{"pending_webhooks": 3}');
  if (v_result ->> 'duplicate')::boolean is not true then raise exception 'B3 expected duplicate, got %', v_result; end if;
  select attempts into v_count from public.commerce_stripe_events where event_id = 'evt_pay_1_paid';
  if v_count <> 1 then raise exception 'B3 duplicate incremented attempts to %', v_count; end if;
  select count(*) into v_count from public.commerce_fulfillments where order_id = '8d8e7f10-0000-4000-8000-000000000001';
  if v_count <> 1 then raise exception 'B3 duplicate delivery created another fulfillment'; end if;

  -- A stale failure delivered after success does not regress payment state.
  perform pg_temp.deliver(pg_temp.evt('evt_pay_1_failed_late', 'payment_intent.payment_failed', 1796000005,
    jsonb_build_object('id', 'pi_pay_1')));
  select status into v_status from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000001';
  if v_status <> 'succeeded' then raise exception 'B4 stale failure regressed payment to %', v_status; end if;
end $$;

-- B5. Terminal delivery integrity: never replace or reapply the original ledger.
do $$
declare
  v_event jsonb;
  v_result jsonb;
  v_original jsonb;
  v_count integer;
begin
  v_event := pg_temp.evt('evt_pay_1_paid', 'checkout.session.async_payment_succeeded', 1796000010,
    pg_temp.session('cs_pay_1', '8d8e7f10-0000-4000-8000-000000000001', '5000', '"usd"', 'pi_pay_1'));
  select to_jsonb(e) into strict v_original from public.commerce_stripe_events e where event_id = 'evt_pay_1_paid';

  v_result := pg_temp.deliver(jsonb_set(v_event, '{data,object,amount_total}', '4999'));
  if v_result ->> 'state' is distinct from 'review' or (v_result ->> 'review')::boolean is not true
    or coalesce((v_result ->> 'duplicate')::boolean, false)
    or (v_result ->> 'reconciled')::boolean is distinct from false then
    raise exception 'B5 changed terminal amount did not enter review: %', v_result;
  end if;
  -- Repeated mismatch and changed event type must not be recognized as duplicates.
  v_result := pg_temp.deliver(jsonb_set(v_event, '{data,object,amount_total}', '4999'));
  if v_result ->> 'state' is distinct from 'review' or coalesce((v_result ->> 'duplicate')::boolean, false) then
    raise exception 'B5 repeated mismatch incorrectly accepted: %', v_result;
  end if;
  v_result := pg_temp.deliver(jsonb_set(v_event, '{type}', '"checkout.session.completed"'));
  if v_result ->> 'state' is distinct from 'review' or coalesce((v_result ->> 'duplicate')::boolean, false) then
    raise exception 'B5 changed terminal event type incorrectly accepted: %', v_result;
  end if;
  select count(*) into v_count from public.commerce_payment_reviews
    where provider_event_id = 'evt_pay_1_paid' and kind = 'event_payload_mismatch';
  if v_count <> 1 then raise exception 'B5 expected exactly one mismatch review, got %', v_count; end if;
  if (select to_jsonb(e) from public.commerce_stripe_events e where event_id = 'evt_pay_1_paid') is distinct from v_original then
    raise exception 'B5 terminal ledger changed after mismatched delivery';
  end if;
  if (select status from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000001') is distinct from 'succeeded'
    or (select count(*) from public.commerce_fulfillments where order_id = '8d8e7f10-0000-4000-8000-000000000001') <> 1 then
    raise exception 'B5 mismatched delivery changed payment or fulfillment';
  end if;
  v_result := pg_temp.deliver(v_event);
  if (v_result ->> 'duplicate')::boolean is not true or v_result ->> 'state' is distinct from 'processed' then
    raise exception 'B5 original matching delivery no longer deduplicates: %', v_result;
  end if;

  -- Legacy processed rows have no historical hash: do not invent one or reapply them.
  insert into public.commerce_stripe_events(event_id, event_type, event_created_at, processing_state, attempts)
    values ('evt_pay_legacy_unverified', 'checkout.session.async_payment_succeeded', to_timestamp(1796000010), 'processed', 1);
  select to_jsonb(e) into strict v_original from public.commerce_stripe_events e where event_id = 'evt_pay_legacy_unverified';
  v_result := pg_temp.deliver(jsonb_set(v_event, '{id}', '"evt_pay_legacy_unverified"'));
  if v_result ->> 'state' is distinct from 'review' or coalesce((v_result ->> 'duplicate')::boolean, false)
    or (select to_jsonb(e) from public.commerce_stripe_events e where event_id = 'evt_pay_legacy_unverified') is distinct from v_original then
    raise exception 'B5 legacy terminal event was not quarantined intact: %', v_result;
  end if;
end $$;

-- C. Refunds keyed by Stripe refund id; cumulative accounting bounded by capture.
do $$
declare
  v_result jsonb;
  v_status text;
  v_count integer;
  v_sum integer;
begin
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_1_re1', 'refund.created', 1796000020, pg_temp.refund('re_pay_1a', 'pi_pay_1', 2000)));
  if v_result ->> 'state' <> 'processed' then raise exception 'C1 expected processed refund, got %', v_result; end if;
  select status, provider_amount_refunded into v_status, v_sum from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000001';
  if v_status <> 'partially_refunded' or v_sum <> 2000 then raise exception 'C1 partial refund state % / %', v_status, v_sum; end if;
  select status into v_status from public.commerce_fulfillments where order_id = '8d8e7f10-0000-4000-8000-000000000001';
  if v_status <> 'required' then raise exception 'C1 partial refund changed fulfillment to %', v_status; end if;

  -- Same refund seen again through refund.updated and charge.refunded: still one row.
  perform pg_temp.deliver(pg_temp.evt('evt_pay_1_re1_upd', 'refund.updated', 1796000021, pg_temp.refund('re_pay_1a', 'pi_pay_1', 2000)));
  perform pg_temp.deliver(pg_temp.evt('evt_pay_1_charge_1', 'charge.refunded', 1796000022, jsonb_build_object(
    'id', 'ch_pay_1', 'object', 'charge', 'payment_intent', 'pi_pay_1', 'amount', 5000, 'amount_refunded', 2000, 'currency', 'usd',
    'refunds', jsonb_build_object('data', jsonb_build_array(pg_temp.refund('re_pay_1a', 'pi_pay_1', 2000))))));
  select count(*), sum(amount) into v_count, v_sum from public.commerce_refunds where payment_id = '8d8e7f10-1111-4000-8000-000000000001';
  if v_count <> 1 or v_sum <> 2000 then raise exception 'C2 expected one 2000 refund row, got % / %', v_count, v_sum; end if;

  -- Second refund completes the capture: order refunded, unstarted fulfillment cancelled.
  perform pg_temp.deliver(pg_temp.evt('evt_pay_1_re2', 'refund.created', 1796000030, pg_temp.refund('re_pay_1b', 'pi_pay_1', 3000)));
  select status, provider_amount_refunded into v_status, v_sum from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000001';
  if v_status <> 'refunded' or v_sum <> 5000 then raise exception 'C3 full refund state % / %', v_status, v_sum; end if;
  select status into v_status from public.commerce_orders where id = '8d8e7f10-0000-4000-8000-000000000001';
  if v_status <> 'refunded' then raise exception 'C3 expected refunded order, got %', v_status; end if;
  select status into v_status from public.commerce_fulfillments where order_id = '8d8e7f10-0000-4000-8000-000000000001';
  if v_status <> 'cancelled' then raise exception 'C3 expected cancelled fulfillment, got %', v_status; end if;

  -- Anything beyond the captured amount is a review, never a refund row.
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_1_re3', 'refund.created', 1796000040, pg_temp.refund('re_pay_1c', 'pi_pay_1', 1)));
  if v_result ->> 'state' <> 'review' then raise exception 'C4 expected review for over-capture refund, got %', v_result; end if;
  select count(*) into v_count from public.commerce_payment_reviews where provider_event_id = 'evt_pay_1_re3' and kind = 'refund_exceeds_capture';
  if v_count <> 1 then raise exception 'C4 missing refund_exceeds_capture review'; end if;
  select coalesce(sum(amount), 0) into v_sum from public.commerce_refunds where payment_id = '8d8e7f10-1111-4000-8000-000000000001' and status = 'succeeded';
  if v_sum <> 5000 then raise exception 'C4 refunds exceed capture: %', v_sum; end if;

  select count(*) into v_count from public.commerce_refunds where provider_refund_id like 'evt\_%';
  if v_count <> 0 then raise exception 'C5 a refund row is keyed by an event id'; end if;
end $$;

-- D. Monetary mismatch: terminal review, never paid.
do $$
declare
  v_result jsonb;
  v_status text;
  v_count integer;
  v_case record;
begin
  for v_case in select * from (values
    ('evt_pay_2_amount', 'checkout_amount_mismatch', '2000'::jsonb, '"usd"'::jsonb),
    ('evt_pay_2_currency', 'checkout_currency_mismatch', '1000'::jsonb, '"eur"'::jsonb),
    ('evt_pay_2_missing', 'checkout_amount_mismatch', null::jsonb, '"usd"'::jsonb),
    ('evt_pay_2_null_currency', 'checkout_currency_mismatch', '1000'::jsonb, 'null'::jsonb),
    ('evt_pay_2_string', 'checkout_amount_mismatch', '"1000"'::jsonb, '"usd"'::jsonb),
    ('evt_pay_2_fraction', 'checkout_amount_mismatch', '1000.5'::jsonb, '"usd"'::jsonb)
  ) v(event_id, kind, amount, currency) loop
    v_result := pg_temp.deliver(pg_temp.evt(v_case.event_id, 'checkout.session.completed', 1796000100,
      pg_temp.session('cs_pay_2', '8d8e7f10-0000-4000-8000-000000000002', v_case.amount, v_case.currency, 'pi_pay_2')));
    if v_result ->> 'state' <> 'review' or (v_result ->> 'reconciled')::boolean then
      raise exception 'D % expected terminal review, got %', v_case.event_id, v_result;
    end if;
    select count(*) into v_count from public.commerce_payment_reviews
    where provider_event_id = v_case.event_id and kind = v_case.kind and status = 'open'
      and order_id = '8d8e7f10-0000-4000-8000-000000000002';
    if v_count <> 1 then raise exception 'D % missing % review', v_case.event_id, v_case.kind; end if;
    select processing_state into v_status from public.commerce_stripe_events where event_id = v_case.event_id;
    if v_status <> 'review' then raise exception 'D % ledger state %', v_case.event_id, v_status; end if;
  end loop;

  select status into v_status from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000002';
  if v_status <> 'pending' then raise exception 'D mismatch changed payment to %', v_status; end if;
  if exists (select 1 from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000002'
    and (provider_checkout_session_id is distinct from 'cs_pay_2' or provider_payment_intent_id is not null)) then
    raise exception 'D monetary mismatch changed provider identifiers';
  end if;
  select status into v_status from public.commerce_orders where id = '8d8e7f10-0000-4000-8000-000000000002';
  if v_status <> 'pending_payment' then raise exception 'D mismatch changed order to %', v_status; end if;
  select count(*) into v_count from public.commerce_fulfillments where order_id = '8d8e7f10-0000-4000-8000-000000000002';
  if v_count <> 0 then raise exception 'D mismatch created fulfillment'; end if;
  -- Redelivery of a reviewed event is a duplicate, not a second review.
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_2_amount', 'checkout.session.completed', 1796000100,
    pg_temp.session('cs_pay_2', '8d8e7f10-0000-4000-8000-000000000002', '2000', '"usd"', 'pi_pay_2')));
  if (v_result ->> 'duplicate')::boolean is not true then raise exception 'D redelivery not a duplicate: %', v_result; end if;

  -- Refund money that disagrees with the recorded payment is reviewed too.
  perform pg_temp.deliver(pg_temp.evt('evt_pay_1_charge_eur', 'charge.refunded', 1796000110, jsonb_build_object(
    'id', 'ch_pay_1', 'payment_intent', 'pi_pay_1', 'amount', 5000, 'amount_refunded', 5000, 'currency', 'eur')));
  perform pg_temp.deliver(pg_temp.evt('evt_pay_1_charge_gross', 'charge.refunded', 1796000111, jsonb_build_object(
    'id', 'ch_pay_1', 'payment_intent', 'pi_pay_1', 'amount', 4000, 'amount_refunded', 1000, 'currency', 'usd')));
  perform pg_temp.deliver(pg_temp.evt('evt_pay_1_refund_eur', 'refund.created', 1796000112, pg_temp.refund('re_pay_1d', 'pi_pay_1', 10, 'succeeded', 'eur')));
  select count(*) into v_count from public.commerce_payment_reviews
  where provider_event_id in ('evt_pay_1_charge_eur', 'evt_pay_1_charge_gross', 'evt_pay_1_refund_eur')
    and kind in ('refund_currency_mismatch', 'refund_charge_mismatch');
  if v_count <> 3 then raise exception 'D refund money reviews: expected 3, got %', v_count; end if;
end $$;

reset role;
do $$
begin
  if (select count(*) from public.commerce_audit_events
      where action = 'payment.review.checkout_amount_mismatch'
        and resource_id = '8d8e7f10-0000-4000-8000-000000000002') <> 4 then
    raise exception 'D expected four payment review audit events';
  end if;
end $$;
set local role service_role;

-- E. Retryable failure: atomic rollback, durable attempts, bounded retries.
do $$
declare
  v_result jsonb;
  v_ledger public.commerce_stripe_events%rowtype;
  v_count integer;
  v_status text;
  i integer;
begin
  -- Capture order 4, then a charge.refunded whose second listed refund is malformed.
  perform pg_temp.deliver(pg_temp.evt('evt_pay_4_paid', 'checkout.session.completed', 1796000200,
    pg_temp.session('cs_pay_4', '8d8e7f10-0000-4000-8000-000000000004', '3000', '"usd"', 'pi_pay_4')));
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_4_partial_fail', 'charge.refunded', 1796000210, jsonb_build_object(
    'id', 'ch_pay_4', 'payment_intent', 'pi_pay_4', 'amount', 3000, 'amount_refunded', 1500, 'currency', 'usd',
    'refunds', jsonb_build_object('data', jsonb_build_array(
      pg_temp.refund('re_pay_4a', 'pi_pay_4', 1000), pg_temp.refund('re_pay_4b', 'pi_pay_4', 500, 'mystery'))))));
  if (v_result ->> 'retry')::boolean is not true or v_result ->> 'state' <> 'failed' then
    raise exception 'E1 expected retryable failure, got %', v_result;
  end if;
  select count(*) into v_count from public.commerce_refunds where payment_id = '8d8e7f10-1111-4000-8000-000000000004';
  if v_count <> 0 then raise exception 'E1 failed event left % refund rows', v_count; end if;
  select status into v_status from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000004';
  if v_status <> 'succeeded' then raise exception 'E1 failed event changed payment to %', v_status; end if;
  select * into v_ledger from public.commerce_stripe_events where event_id = 'evt_pay_4_partial_fail';
  if v_ledger.processing_state <> 'failed' or v_ledger.attempts <> 1 or v_ledger.last_error not like '22023:%' then
    raise exception 'E1 ledger did not record the failed attempt: %', row_to_json(v_ledger);
  end if;

  -- A refund for a PaymentIntent no payment knows yet stays retryable, then parks for review.
  for i in 1..7 loop
    v_result := pg_temp.deliver(pg_temp.evt('evt_pay_unknown_refund', 'refund.created', 1796000220, pg_temp.refund('re_unknown', 'pi_unknown', 100)));
    if (v_result ->> 'retry')::boolean is not true then raise exception 'E2 attempt % not retryable: %', i, v_result; end if;
  end loop;
  select * into v_ledger from public.commerce_stripe_events where event_id = 'evt_pay_unknown_refund';
  if v_ledger.attempts <> 7 or v_ledger.processing_state <> 'failed' or v_ledger.last_error not like 'P0002:%' then
    raise exception 'E2 ledger attempts wrong: %', row_to_json(v_ledger);
  end if;
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_unknown_refund', 'refund.created', 1796000220, pg_temp.refund('re_unknown', 'pi_unknown', 100)));
  if v_result ->> 'state' <> 'review' then raise exception 'E3 expected review after attempt budget, got %', v_result; end if;
  select count(*) into v_count from public.commerce_payment_reviews where provider_event_id = 'evt_pay_unknown_refund' and kind = 'unmatched_provider_event';
  if v_count <> 1 then raise exception 'E3 missing unmatched_provider_event review'; end if;

  -- A failed event whose redelivered body differs is never applied.
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_4_partial_fail', 'charge.refunded', 1796000210, jsonb_build_object(
    'id', 'ch_pay_4', 'payment_intent', 'pi_pay_4', 'amount', 3000, 'amount_refunded', 3000, 'currency', 'usd')));
  if v_result ->> 'state' <> 'review' then raise exception 'E4 expected payload mismatch review, got %', v_result; end if;
  select count(*) into v_count from public.commerce_refunds where payment_id = '8d8e7f10-1111-4000-8000-000000000004';
  select status into v_status from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000004';
  if v_count <> 0 or v_status <> 'succeeded' then raise exception 'E4 mismatched payload was applied'; end if;
end $$;

-- F. Fulfillment reconciliation after a full refund.
reset role;
update public.commerce_fulfillments set status = 'ordered' where order_id = '8d8e7f10-0000-4000-8000-000000000004';
set local role service_role;
do $$
declare
  v_result jsonb;
  v_fulfillment public.commerce_fulfillments%rowtype;
  v_status text;
  v_count integer;
begin
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_4_full', 'refund.created', 1796000300, pg_temp.refund('re_pay_4c', 'pi_pay_4', 3000)));
  if v_result ->> 'state' <> 'review' then raise exception 'F1 expected hold review, got %', v_result; end if;
  select * into v_fulfillment from public.commerce_fulfillments where order_id = '8d8e7f10-0000-4000-8000-000000000004';
  if v_fulfillment.status <> 'ordered' or v_fulfillment.hold_reason is null or v_fulfillment.held_at is null then
    raise exception 'F1 in-flight fulfillment not held: %', row_to_json(v_fulfillment);
  end if;
  select count(*) into v_count from public.commerce_payment_reviews where provider_event_id = 'evt_pay_4_full' and kind = 'refund_hold_fulfillment';
  if v_count <> 1 then raise exception 'F1 missing refund_hold_fulfillment review'; end if;
  select status into v_status from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000004';
  if v_status <> 'refunded' then raise exception 'F1 payment not refunded: %', v_status; end if;

  perform pg_temp.deliver(pg_temp.evt('evt_pay_5_paid', 'checkout.session.completed', 1796000310,
    pg_temp.session('cs_pay_5', '8d8e7f10-0000-4000-8000-000000000005', '3000', '"usd"', 'pi_pay_5')));
end $$;

reset role;
update public.commerce_fulfillments set status = 'shipped', shipped_at = now() where order_id = '8d8e7f10-0000-4000-8000-000000000005';
update public.commerce_orders set status = 'fulfilled', fulfilled_at = now() where id = '8d8e7f10-0000-4000-8000-000000000005';
set local role service_role;
do $$
declare
  v_result jsonb;
  v_status text;
  v_count integer;
begin
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_5_full', 'charge.refunded', 1796000320, jsonb_build_object(
    'id', 'ch_pay_5', 'payment_intent', 'pi_pay_5', 'amount', 3000, 'amount_refunded', 3000, 'currency', 'usd')));
  if v_result ->> 'state' <> 'review' then raise exception 'F2 expected after-shipment review, got %', v_result; end if;
  select status into v_status from public.commerce_fulfillments where order_id = '8d8e7f10-0000-4000-8000-000000000005';
  if v_status <> 'shipped' then raise exception 'F2 shipped fulfillment mutated to %', v_status; end if;
  select status into v_status from public.commerce_orders where id = '8d8e7f10-0000-4000-8000-000000000005';
  if v_status <> 'fulfilled' then raise exception 'F2 shipped order mutated to %', v_status; end if;
  select count(*) into v_count from public.commerce_payment_reviews where provider_event_id = 'evt_pay_5_full' and kind = 'refund_after_shipment';
  if v_count <> 1 then raise exception 'F2 missing refund_after_shipment review'; end if;
  select status into v_status from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000005';
  if v_status <> 'refunded' then raise exception 'F2 payment money state not recorded: %', v_status; end if;
end $$;

-- G. Session expiry (#153) and a late paid event for the closed checkout.
do $$
declare
  v_result jsonb;
  v_status text;
  v_count integer;
begin
  perform pg_temp.deliver(pg_temp.evt('evt_pay_6_expired', 'checkout.session.expired', 1796000400,
    jsonb_build_object('id', 'cs_pay_6', 'object', 'checkout.session', 'status', 'expired')));
  select status into v_status from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000006';
  if v_status <> 'cancelled' then raise exception 'G1 expired session payment %', v_status; end if;
  select status into v_status from public.commerce_orders where id = '8d8e7f10-0000-4000-8000-000000000006';
  if v_status <> 'cancelled' then raise exception 'G1 expired session order %', v_status; end if;

  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_6_paid', 'checkout.session.completed', 1796000410,
    pg_temp.session('cs_pay_6', '8d8e7f10-0000-4000-8000-000000000006', '2000', '"usd"', 'pi_pay_6')));
  if v_result ->> 'state' <> 'review' then raise exception 'G2 expected review, got %', v_result; end if;
  select status into v_status from public.commerce_orders where id = '8d8e7f10-0000-4000-8000-000000000006';
  if v_status <> 'cancelled' then raise exception 'G2 cancelled order revived: %', v_status; end if;
  select count(*) into v_count from public.commerce_fulfillments where order_id = '8d8e7f10-0000-4000-8000-000000000006';
  if v_count <> 0 then raise exception 'G2 cancelled order created fulfillment'; end if;

  -- The operator refunds it in Stripe: recorded against the payment, nothing reopened.
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_6_refund', 'refund.created', 1796000420, pg_temp.refund('re_pay_6', 'pi_pay_6', 2000)));
  if v_result ->> 'state' <> 'processed' then raise exception 'G3 refund of reviewed payment: %', v_result; end if;
  select count(*) into v_count from public.commerce_refunds where provider_refund_id = 're_pay_6' and status = 'succeeded';
  if v_count <> 1 then raise exception 'G3 refund row missing'; end if;
  select status into v_status from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000006';
  if v_status <> 'cancelled' then raise exception 'G3 reviewed payment changed to %', v_status; end if;
end $$;

-- H. Refund delivered before its payment, then retried after it.
do $$
declare
  v_result jsonb;
  v_status text;
begin
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_7_refund', 'refund.created', 1796000510, pg_temp.refund('re_pay_7', 'pi_pay_7', 1000)));
  if (v_result ->> 'retry')::boolean is not true then raise exception 'H1 early refund not retryable: %', v_result; end if;
  perform pg_temp.deliver(pg_temp.evt('evt_pay_7_paid', 'checkout.session.completed', 1796000500,
    pg_temp.session('cs_pay_7', '8d8e7f10-0000-4000-8000-000000000007', '4000', '"usd"', 'pi_pay_7')));
  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_7_refund', 'refund.created', 1796000510, pg_temp.refund('re_pay_7', 'pi_pay_7', 1000)));
  if v_result ->> 'state' <> 'processed' then raise exception 'H2 retried refund: %', v_result; end if;
  select status into v_status from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000007';
  if v_status <> 'partially_refunded' then raise exception 'H2 payment %', v_status; end if;
  if (select attempts from public.commerce_stripe_events where event_id = 'evt_pay_7_refund') <> 2 then
    raise exception 'H2 expected two recorded attempts';
  end if;
end $$;

-- H'. Refund state moves forward only; a reversal after success is reviewed.
do $$
declare
  v_result jsonb;
  v_status text;
  v_total integer;
begin
  -- An older pending snapshot of a succeeded refund (same second) does not regress it.
  perform pg_temp.deliver(pg_temp.evt('evt_pay_7_refund_pending_late', 'refund.updated', 1796000510, pg_temp.refund('re_pay_7', 'pi_pay_7', 1000, 'pending')));
  select status into v_status from public.commerce_refunds where provider_refund_id = 're_pay_7';
  if v_status <> 'succeeded' then raise exception 'H3 refund regressed to %', v_status; end if;

  perform pg_temp.deliver(pg_temp.evt('evt_pay_7b_pending', 'refund.created', 1796000520, pg_temp.refund('re_pay_7b', 'pi_pay_7', 500, 'pending')));
  select provider_amount_refunded into v_total from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000007';
  if v_total <> 1000 then raise exception 'H4 pending refund counted as refunded: %', v_total; end if;
  perform pg_temp.deliver(pg_temp.evt('evt_pay_7b_succeeded', 'refund.updated', 1796000530, pg_temp.refund('re_pay_7b', 'pi_pay_7', 500)));
  select provider_amount_refunded into v_total from public.commerce_payments where id = '8d8e7f10-1111-4000-8000-000000000007';
  if v_total <> 1500 then raise exception 'H5 succeeded refund not counted: %', v_total; end if;

  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_7_refund_failed', 'refund.failed', 1796000540, pg_temp.refund('re_pay_7', 'pi_pay_7', 1000, 'failed')));
  if v_result ->> 'state' <> 'review' then raise exception 'H6 reversal not reviewed: %', v_result; end if;
  select status into v_status from public.commerce_refunds where provider_refund_id = 're_pay_7';
  if v_status <> 'failed' then raise exception 'H6 refund status %', v_status; end if;
  if not exists (select 1 from public.commerce_payment_reviews where provider_event_id = 'evt_pay_7_refund_failed' and kind = 'refund_reversed') then
    raise exception 'H6 missing refund_reversed review';
  end if;
end $$;

-- I/J. Foreign sessions and unknown types are ignored; a session that completes before
-- checkout persisted its id is linked by order.
do $$
declare
  v_result jsonb;
  v_status text;
begin
  v_result := pg_temp.deliver(pg_temp.evt('evt_foreign_session', 'checkout.session.completed', 1796000600,
    jsonb_build_object('id', 'cs_not_shop', 'payment_status', 'paid', 'amount_total', 100, 'currency', 'usd')));
  if v_result ->> 'state' <> 'ignored' then raise exception 'I1 foreign session: %', v_result; end if;
  v_result := pg_temp.deliver(pg_temp.evt('evt_unknown_type', 'customer.created', 1796000600, jsonb_build_object('id', 'cus_1')));
  if v_result ->> 'state' <> 'ignored' then raise exception 'I2 unknown type: %', v_result; end if;

  v_result := pg_temp.deliver(pg_temp.evt('evt_pay_8_paid', 'checkout.session.completed', 1796000610,
    pg_temp.session('cs_pay_8', '8d8e7f10-0000-4000-8000-000000000008', '1500', '"usd"', 'pi_pay_8')));
  if v_result ->> 'state' <> 'processed' then raise exception 'J1 unlinked session: %', v_result; end if;
  select status into v_status from public.commerce_payments
  where id = '8d8e7f10-1111-4000-8000-000000000008' and provider_checkout_session_id = 'cs_pay_8';
  if v_status is distinct from 'succeeded' then raise exception 'J1 session not linked or not paid: %', v_status; end if;
end $$;
reset role;

-- K. Review queue visibility: authenticated non-operators see nothing; operators read it.
insert into auth.users (id, email, aud, role) values
  ('8d8e7f10-2222-4000-8000-000000000001', 'payments-operator@example.invalid', 'authenticated', 'authenticated'),
  ('8d8e7f10-2222-4000-8000-000000000002', 'payments-customer@example.invalid', 'authenticated', 'authenticated');
insert into public.platform_admins (user_id, role, active) values ('8d8e7f10-2222-4000-8000-000000000001', 'operator', true);

select set_config('request.jwt.claims', '{"sub":"8d8e7f10-2222-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.commerce_payment_reviews) <> 0 then raise exception 'K1 customer can read payment reviews'; end if;
  begin
    perform 1 from public.commerce_stripe_events;
    raise exception 'K1 authenticated read the payment event ledger';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.commerce_payment_reviews set status = 'resolved';
    raise exception 'K1 authenticated updated payment reviews';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

select set_config('request.jwt.claims', '{"sub":"8d8e7f10-2222-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.commerce_payment_reviews) = 0 then raise exception 'K2 operator cannot read payment reviews'; end if;
end $$;
reset role;

rollback;
\echo stripe_webhook_atomicity: ok
