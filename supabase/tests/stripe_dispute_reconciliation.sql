-- Dispute reconciliation contract (20261207140000_payment_disputes.sql) through the
-- public.process_stripe_webhook_event ledger entry point.
-- Runs after the full migration history (scripts/db/replay-migrations.sh tests).
-- All fixtures are rolled back. Never point this at production.
\set ON_ERROR_STOP on
begin;

create function pg_temp.evt(p_id text, p_type text, p_created bigint, p_object jsonb)
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', p_id, 'object', 'event', 'type', p_type, 'created', p_created,
    'livemode', false, 'pending_webhooks', 1, 'data', jsonb_build_object('object', p_object));
$$;

create function pg_temp.session(p_id text, p_order uuid, p_amount bigint, p_intent text)
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', p_id, 'object', 'checkout.session', 'payment_status', 'paid',
    'amount_total', p_amount, 'currency', 'usd', 'payment_intent', p_intent,
    'client_reference_id', p_order, 'metadata', jsonb_build_object('order_id', p_order));
$$;

create function pg_temp.dispute(p_id text, p_intent text, p_amount bigint, p_status text, p_currency text default 'usd')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', p_id, 'object', 'dispute', 'payment_intent', p_intent, 'charge', 'ch_' || p_intent,
    'amount', p_amount, 'currency', p_currency, 'status', p_status, 'reason', 'fraudulent',
    'evidence_details', jsonb_build_object('due_by', 1797000000));
$$;

create function pg_temp.deliver(p_event jsonb) returns jsonb language sql as $$
  select public.process_stripe_webhook_event(p_event);
$$;

-- Fixtures: orders 1..4 with one pending Stripe payment each, all paid through the ledger.
insert into public.commerce_orders (id, email, billing_address, shipping_address, subtotal_amount, total_amount, currency, status)
select ('8d8e7f10-3333-4000-8000-00000000000' || n)::uuid, 'disputes-' || n || '@example.invalid', '{}', '{}', 5000, 5000, 'USD', 'pending_payment'
from generate_series(1, 4) n;
insert into public.commerce_payments (id, order_id, provider, provider_checkout_session_id, amount, currency, status, verified)
select ('8d8e7f10-4444-4000-8000-00000000000' || n)::uuid, ('8d8e7f10-3333-4000-8000-00000000000' || n)::uuid, 'stripe',
  'cs_dsp_' || n, 5000, 'USD', 'pending', false
from generate_series(1, 4) n;

set local role service_role;
do $$
declare
  n integer;
  v_result jsonb;
begin
  for n in 1..4 loop
    v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_paid_' || n, 'checkout.session.completed', 1796100000 + n,
      pg_temp.session('cs_dsp_' || n, ('8d8e7f10-3333-4000-8000-00000000000' || n)::uuid, 5000, 'pi_dsp_' || n)));
    if v_result ->> 'state' <> 'processed' then raise exception 'fixture: payment % not paid: %', n, v_result; end if;
  end loop;
end $$;
reset role;
update public.commerce_fulfillments set status = 'shipped', shipped_at = now()
where order_id = '8d8e7f10-3333-4000-8000-000000000002';

-- A. Authority: API roles cannot read disputes; service_role cannot bypass the ledger.
do $$
begin
  if has_table_privilege('anon', 'public.commerce_disputes', 'SELECT')
    or has_table_privilege('authenticated', 'public.commerce_disputes', 'INSERT')
    or has_table_privilege('authenticated', 'public.commerce_disputes', 'UPDATE') then
    raise exception 'A1 API roles have write or anonymous read access to disputes';
  end if;
  if has_function_privilege('service_role', 'private.commerce_stripe_dispute_event(text,text,timestamptz,jsonb)', 'EXECUTE')
    or has_function_privilege('service_role', 'private.commerce_stripe_apply_event(text,text,timestamptz,jsonb)', 'EXECUTE') then
    raise exception 'A1 service_role can bypass the ledger through a private dispute function';
  end if;
end $$;

set local role service_role;

-- B. Lifecycle: open, hold, funds withdrawn, lost, late open event, conflicting outcome.
do $$
declare
  v_result jsonb;
  v_dispute public.commerce_disputes%rowtype;
  v_fulfillment public.commerce_fulfillments%rowtype;
  v_status text;
  v_count integer;
begin
  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_1_created', 'charge.dispute.created', 1796100100,
    pg_temp.dispute('dp_1', 'pi_dsp_1', 5000, 'needs_response')));
  if v_result ->> 'state' <> 'review' or (v_result ->> 'reconciled')::boolean is not true then
    raise exception 'B1 expected recorded dispute with review, got %', v_result;
  end if;
  select * into v_dispute from public.commerce_disputes where provider_dispute_id = 'dp_1';
  if v_dispute.status <> 'needs_response' or v_dispute.amount <> 5000 or v_dispute.currency <> 'USD'
    or v_dispute.payment_id <> '8d8e7f10-4444-4000-8000-000000000001' or v_dispute.evidence_due_by <> to_timestamp(1797000000)
    or v_dispute.closed_at is not null then
    raise exception 'B1 dispute row incorrect: %', row_to_json(v_dispute);
  end if;
  select * into v_fulfillment from public.commerce_fulfillments where order_id = '8d8e7f10-3333-4000-8000-000000000001';
  if v_fulfillment.status <> 'required' or v_fulfillment.hold_reason <> 'provider_dispute' or v_fulfillment.held_at is null then
    raise exception 'B1 unshipped fulfillment not held: %', row_to_json(v_fulfillment);
  end if;
  select count(*) into v_count from public.commerce_payment_reviews
  where provider_event_id = 'evt_dsp_1_created' and kind = 'dispute_opened' and provider_dispute_id = 'dp_1' and status = 'open';
  if v_count <> 1 then raise exception 'B1 missing dispute_opened review'; end if;
  select status into v_status from public.commerce_payments where id = '8d8e7f10-4444-4000-8000-000000000001';
  if v_status <> 'succeeded' then raise exception 'B1 dispute changed payment status to %', v_status; end if;

  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_1_created', 'charge.dispute.created', 1796100100,
    pg_temp.dispute('dp_1', 'pi_dsp_1', 5000, 'needs_response')) || '{"pending_webhooks": 2}');
  if (v_result ->> 'duplicate')::boolean is not true then raise exception 'B2 expected duplicate, got %', v_result; end if;

  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_1_withdrawn', 'charge.dispute.funds_withdrawn', 1796100110,
    pg_temp.dispute('dp_1', 'pi_dsp_1', 5000, 'needs_response')));
  if v_result ->> 'state' <> 'processed' then raise exception 'B3 expected processed funds_withdrawn, got %', v_result; end if;
  select * into v_dispute from public.commerce_disputes where provider_dispute_id = 'dp_1';
  if v_dispute.funds_withdrawn_at <> to_timestamp(1796100110) then raise exception 'B3 funds_withdrawn_at not recorded'; end if;
  select count(*) into v_count from public.commerce_payment_reviews where provider_dispute_id = 'dp_1';
  if v_count <> 1 then raise exception 'B3 funds_withdrawn opened another review'; end if;

  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_1_lost', 'charge.dispute.closed', 1796100200,
    pg_temp.dispute('dp_1', 'pi_dsp_1', 5000, 'lost')));
  if v_result ->> 'state' <> 'review' then raise exception 'B4 expected lost review, got %', v_result; end if;
  select * into v_dispute from public.commerce_disputes where provider_dispute_id = 'dp_1';
  if v_dispute.status <> 'lost' or v_dispute.closed_at <> to_timestamp(1796100200) then
    raise exception 'B4 dispute not closed as lost: %', row_to_json(v_dispute);
  end if;
  select count(*) into v_count from public.commerce_payment_reviews where provider_dispute_id = 'dp_1' and kind = 'dispute_lost';
  if v_count <> 1 then raise exception 'B4 missing dispute_lost review'; end if;

  -- Stripe does not order deliveries: a late open-status update never reopens a closed dispute.
  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_1_late', 'charge.dispute.updated', 1796100150,
    pg_temp.dispute('dp_1', 'pi_dsp_1', 5000, 'under_review')));
  if v_result ->> 'state' <> 'processed' then raise exception 'B5 expected processed late update, got %', v_result; end if;
  select status into v_status from public.commerce_disputes where provider_dispute_id = 'dp_1';
  if v_status <> 'lost' then raise exception 'B5 late update reopened dispute to %', v_status; end if;

  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_1_won', 'charge.dispute.closed', 1796100300,
    pg_temp.dispute('dp_1', 'pi_dsp_1', 5000, 'won')));
  if v_result ->> 'state' <> 'review' then raise exception 'B6 expected outcome review, got %', v_result; end if;
  select status into v_status from public.commerce_disputes where provider_dispute_id = 'dp_1';
  if v_status <> 'lost' then raise exception 'B6 conflicting outcome overwrote % ', v_status; end if;
  select count(*) into v_count from public.commerce_payment_reviews where provider_dispute_id = 'dp_1' and kind = 'dispute_outcome_changed';
  if v_count <> 1 then raise exception 'B6 missing dispute_outcome_changed review'; end if;

  -- An appeal filed after the loss reopens it; the appeal decision closes it again.
  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_1_appeal', 'charge.dispute.updated', 1796100400,
    pg_temp.dispute('dp_1', 'pi_dsp_1', 5000, 'appeal_under_review')));
  select * into v_dispute from public.commerce_disputes where provider_dispute_id = 'dp_1';
  if v_dispute.status <> 'appeal_under_review' or v_dispute.closed_at is not null then
    raise exception 'B7 appeal did not reopen the lost dispute: %', row_to_json(v_dispute);
  end if;
  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_1_appeal_won', 'charge.dispute.closed', 1796100500,
    pg_temp.dispute('dp_1', 'pi_dsp_1', 5000, 'won')));
  select * into v_dispute from public.commerce_disputes where provider_dispute_id = 'dp_1';
  if v_dispute.status <> 'won' or v_dispute.closed_at <> to_timestamp(1796100500) then
    raise exception 'B8 appeal decision not recorded: %', row_to_json(v_dispute);
  end if;
  select count(*) into v_count from public.commerce_payment_reviews where provider_event_id = 'evt_dsp_1_appeal_won';
  if v_count <> 0 then raise exception 'B8 appeal decision opened an outcome review'; end if;
  -- A redelivered appeal event never reopens the decided appeal.
  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_1_appeal_late', 'charge.dispute.updated', 1796100450,
    pg_temp.dispute('dp_1', 'pi_dsp_1', 5000, 'appeal_needs_response')));
  select status into v_status from public.commerce_disputes where provider_dispute_id = 'dp_1';
  if v_status <> 'won' then raise exception 'B9 late appeal event reopened dispute to %', v_status; end if;
end $$;

-- C. Shipped goods are never mutated; the review covers evidence.
do $$
declare
  v_result jsonb;
  v_fulfillment public.commerce_fulfillments%rowtype;
begin
  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_2_created', 'charge.dispute.created', 1796100400,
    pg_temp.dispute('dp_2', 'pi_dsp_2', 2500, 'warning_needs_response')));
  if v_result ->> 'state' <> 'review' then raise exception 'C1 expected review, got %', v_result; end if;
  select * into v_fulfillment from public.commerce_fulfillments where order_id = '8d8e7f10-3333-4000-8000-000000000002';
  if v_fulfillment.status <> 'shipped' or v_fulfillment.hold_reason is not null then
    raise exception 'C1 shipped fulfillment was mutated: %', row_to_json(v_fulfillment);
  end if;
end $$;

-- D. Out of order: a favourable close seen first is recorded without a hold and is not reopened.
do $$
declare
  v_result jsonb;
  v_status text;
  v_hold text;
begin
  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_3_won', 'charge.dispute.closed', 1796100600,
    pg_temp.dispute('dp_3', 'pi_dsp_3', 5000, 'won')));
  if v_result ->> 'state' <> 'review' then raise exception 'D1 expected dispute_opened review, got %', v_result; end if;
  select hold_reason into v_hold from public.commerce_fulfillments where order_id = '8d8e7f10-3333-4000-8000-000000000003';
  if v_hold is not null then raise exception 'D1 favourable outcome held fulfillment'; end if;
  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_3_created', 'charge.dispute.created', 1796100500,
    pg_temp.dispute('dp_3', 'pi_dsp_3', 5000, 'needs_response')));
  select status into v_status from public.commerce_disputes where provider_dispute_id = 'dp_3';
  if v_status <> 'won' then raise exception 'D2 late created event reopened dispute to %', v_status; end if;
end $$;

-- E. Money disagreement is a terminal review with no dispute record.
do $$
declare
  v_result jsonb;
  v_count integer;
begin
  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_4_eur', 'charge.dispute.created', 1796100700,
    pg_temp.dispute('dp_4', 'pi_dsp_4', 5000, 'needs_response', 'eur')));
  if v_result ->> 'state' <> 'review' or (v_result ->> 'reconciled')::boolean is not false then
    raise exception 'E1 expected unreconciled review, got %', v_result;
  end if;
  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_4_over', 'charge.dispute.created', 1796100701,
    pg_temp.dispute('dp_4', 'pi_dsp_4', 9000, 'needs_response')));
  select count(*) into v_count from public.commerce_payment_reviews
  where provider_dispute_id = 'dp_4' and kind = 'dispute_money_mismatch';
  if v_count <> 2 then raise exception 'E1 expected two dispute_money_mismatch reviews, got %', v_count; end if;
  if exists (select 1 from public.commerce_disputes where provider_dispute_id = 'dp_4') then
    raise exception 'E1 mismatched dispute was recorded';
  end if;
end $$;

-- F. Unknown payment or malformed dispute: rolled back and retryable, nothing written.
do $$
declare
  v_result jsonb;
  v_ledger public.commerce_stripe_events%rowtype;
begin
  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_unknown', 'charge.dispute.created', 1796100800,
    pg_temp.dispute('dp_x', 'pi_unknown', 5000, 'needs_response')));
  if (v_result ->> 'retry')::boolean is not true then raise exception 'F1 expected retry, got %', v_result; end if;
  v_result := pg_temp.deliver(pg_temp.evt('evt_dsp_bad', 'charge.dispute.updated', 1796100801,
    pg_temp.dispute('dp_1', 'pi_dsp_1', 5000, 'charge_refunded')));
  if (v_result ->> 'retry')::boolean is not true then raise exception 'F2 expected retry for unknown status, got %', v_result; end if;
  select * into v_ledger from public.commerce_stripe_events where event_id = 'evt_dsp_unknown';
  if v_ledger.processing_state <> 'failed' or v_ledger.attempts <> 1 or v_ledger.last_error is null then
    raise exception 'F1 ledger did not record retryable failure: %', row_to_json(v_ledger);
  end if;
  if exists (select 1 from public.commerce_disputes where provider_dispute_id = 'dp_x')
    or exists (select 1 from public.commerce_payment_reviews where provider_event_id in ('evt_dsp_unknown', 'evt_dsp_bad')) then
    raise exception 'F1 failed dispute event left writes behind';
  end if;
end $$;
reset role;

-- G. Visibility: customers see no disputes; platform operators read them.
insert into auth.users (id, email, aud, role) values
  ('8d8e7f10-5555-4000-8000-000000000001', 'disputes-operator@example.invalid', 'authenticated', 'authenticated'),
  ('8d8e7f10-5555-4000-8000-000000000002', 'disputes-customer@example.invalid', 'authenticated', 'authenticated');
insert into public.platform_admins (user_id, role, active) values ('8d8e7f10-5555-4000-8000-000000000001', 'operator', true);

select set_config('request.jwt.claims', '{"sub":"8d8e7f10-5555-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.commerce_disputes) <> 0 then raise exception 'G1 customer can read disputes'; end if;
end $$;
reset role;

select set_config('request.jwt.claims', '{"sub":"8d8e7f10-5555-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.commerce_disputes) <> 3 then raise exception 'G2 operator cannot read disputes'; end if;
end $$;
reset role;

rollback;
\echo stripe_dispute_reconciliation: ok
