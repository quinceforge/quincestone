-- Atomic payment and refund reconciliation, one database transaction per provider event.
--
-- Supersedes (without editing) the function body from
--   20261121130000_stripe_webhook_atomic_reconciliation.sql  (#144, tightened by #158)
-- Keeps its contract: service-role only, public.process_stripe_webhook_event(jsonb),
-- event claim plus payment/order/fulfillment/refund writes commit together.
-- Changes:
--   * ledger row records payload hash, state, attempts and last error; a failed attempt
--     rolls back every commerce write (savepoint) but commits the attempt record
--   * money or reference disagreement creates a commerce_payment_reviews record and
--     is terminal; it never marks a payment paid
--   * refunds are keyed by the Stripe refund id (re_...), never the event id, and the
--     sum of refunds can never exceed the captured amount
--   * a full refund cancels unstarted fulfillment, holds in-flight fulfillment and
--     opens a review after shipment instead of mutating shipped state
--   * checkout.session.expired and async_payment_failed close the pending checkout (#153)
--
-- Lock order everywhere: ledger row, payment, refund, order, fulfillment.

-- Integer minor-unit amount from a JSON number, or null when absent, null, a string,
-- fractional or negative.
create or replace function private.commerce_json_minor_amount(p_value jsonb)
returns bigint
language sql
immutable
set search_path = pg_catalog
as $$
  select case
    when jsonb_typeof(p_value) = 'number' and p_value::text ~ '^[0-9]{1,15}$' then p_value::text::bigint
  end;
$$;

create or replace function private.commerce_json_text(p_object jsonb, p_key text)
returns text
language sql
immutable
set search_path = pg_catalog
as $$
  select case when jsonb_typeof(p_object -> p_key) = 'string' and p_object ->> p_key <> '' then p_object ->> p_key end;
$$;

create or replace function private.commerce_open_payment_review(
  p_kind text,
  p_event_id text,
  p_order_id uuid,
  p_payment_id uuid,
  p_refund_id text,
  p_expected jsonb,
  p_received jsonb
) returns void
language sql
set search_path = pg_catalog, public, pg_temp
as $$
  insert into public.commerce_payment_reviews(kind, provider_event_id, order_id, payment_id, provider_refund_id, expected, received)
  values (p_kind, p_event_id, p_order_id, p_payment_id, p_refund_id, coalesce(p_expected, '{}'), coalesce(p_received, '{}'))
  on conflict (provider, provider_event_id, kind) do nothing;

  insert into public.commerce_audit_events(action, resource_type, resource_id, metadata)
  values ('payment.review.' || p_kind,
    case when p_order_id is null then 'payment_event' else 'order' end,
    coalesce(p_order_id::text, p_event_id),
    jsonb_build_object('event_id', p_event_id, 'payment_id', p_payment_id, 'refund_id', p_refund_id,
      'expected', p_expected, 'received', p_received));
$$;

-- checkout.session.completed and checkout.session.async_payment_succeeded
create or replace function private.commerce_stripe_checkout_paid(p_event_id text, p_occurred_at timestamptz, p_session jsonb)
returns jsonb
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_session_id text := private.commerce_json_text(p_session, 'id');
  v_order_ref text := coalesce(p_session #>> '{metadata,order_id}', private.commerce_json_text(p_session, 'client_reference_id'));
  v_intent text := private.commerce_json_text(p_session, 'payment_intent');
  v_amount bigint := private.commerce_json_minor_amount(p_session -> 'amount_total');
  v_currency text := private.commerce_json_text(p_session, 'currency');
  v_payment public.commerce_payments%rowtype;
  v_order_status text;
  v_expected jsonb;
  v_received jsonb;
begin
  if v_session_id is null then
    raise exception using errcode = '22023', message = 'Checkout event has no session id';
  end if;

  -- Delayed payment methods complete the session unpaid; async_payment_succeeded follows.
  if coalesce(p_session ->> 'payment_status', '') <> 'paid' then
    return jsonb_build_object('state', 'processed', 'reconciled', false);
  end if;

  select * into v_payment from public.commerce_payments
  where provider = 'stripe' and provider_checkout_session_id = v_session_id
  for update;

  if not found and v_order_ref ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    -- The session can complete before checkout persisted its id; link by order.
    select * into v_payment from public.commerce_payments
    where provider = 'stripe' and order_id = v_order_ref::uuid and provider_checkout_session_id is null
    for update;
    if found then
      update public.commerce_payments set provider_checkout_session_id = v_session_id where id = v_payment.id;
      v_payment.provider_checkout_session_id := v_session_id;
    end if;
  end if;

  if not found then
    if v_order_ref is null then
      -- Not a Shop checkout (no Shop order metadata): nothing to reconcile here.
      return jsonb_build_object('state', 'ignored', 'reconciled', false);
    end if;
    raise exception using errcode = 'P0002', message = 'Payment record not found for checkout session';
  end if;

  v_expected := jsonb_build_object('order_id', v_payment.order_id, 'amount', v_payment.amount, 'currency', upper(v_payment.currency));
  v_received := jsonb_build_object('order_id', v_order_ref, 'amount_total', p_session -> 'amount_total',
    'currency', p_session -> 'currency', 'checkout_session_id', v_session_id, 'payment_intent_id', v_intent);

  select status into v_order_status from public.commerce_orders where id = v_payment.order_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Order record not found';
  end if;

  -- Remember the PaymentIntent even when the event is not applied, so a later refund
  -- of this payment can be matched to the open review.
  if v_intent is not null and v_payment.provider_payment_intent_id is null then
    update public.commerce_payments set provider_payment_intent_id = v_intent where id = v_payment.id;
  end if;

  if lower(v_order_ref) is distinct from v_payment.order_id::text then
    perform private.commerce_open_payment_review('checkout_order_mismatch', p_event_id, v_payment.order_id, v_payment.id, null, v_expected, v_received);
    return jsonb_build_object('state', 'review', 'reconciled', false, 'review', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;
  if v_amount is null or v_amount <> v_payment.amount then
    perform private.commerce_open_payment_review('checkout_amount_mismatch', p_event_id, v_payment.order_id, v_payment.id, null, v_expected, v_received);
    return jsonb_build_object('state', 'review', 'reconciled', false, 'review', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;
  if v_currency is null or lower(v_currency) <> lower(v_payment.currency) then
    perform private.commerce_open_payment_review('checkout_currency_mismatch', p_event_id, v_payment.order_id, v_payment.id, null, v_expected, v_received);
    return jsonb_build_object('state', 'review', 'reconciled', false, 'review', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;

  if v_payment.status = 'succeeded' then
    -- Already applied by another paid event for this session: idempotent.
    return jsonb_build_object('state', 'processed', 'reconciled', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;

  if v_payment.status in ('refunded', 'partially_refunded')
    and v_payment.provider_event_created_at is not null and p_occurred_at <= v_payment.provider_event_created_at then
    -- Stale paid event delivered after its own refund: nothing to apply.
    return jsonb_build_object('state', 'processed', 'reconciled', true, 'stale', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;

  -- A valid payment for a cancelled/refunded/returned order or a closed payment is
  -- an operator decision, never automatic fulfillment.
  if v_order_status in ('cancelled', 'refunded', 'returned')
    or v_payment.status in ('cancelled', 'refunded', 'partially_refunded') then
    perform private.commerce_open_payment_review('paid_order_not_payable', p_event_id, v_payment.order_id, v_payment.id, null,
      v_expected || jsonb_build_object('order_status', v_order_status, 'payment_status', v_payment.status), v_received);
    return jsonb_build_object('state', 'review', 'reconciled', false, 'review', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;

  update public.commerce_payments
  set provider_event_id = p_event_id,
      provider_event_created_at = greatest(coalesce(provider_event_created_at, p_occurred_at), p_occurred_at),
      provider_payment_intent_id = coalesce(v_intent, provider_payment_intent_id),
      verified = true,
      status = 'succeeded'
  where id = v_payment.id;

  if v_order_status in ('pending_payment', 'paid') then
    update public.commerce_orders
    set status = 'fulfillment_required', paid_at = coalesce(paid_at, p_occurred_at)
    where id = v_payment.order_id;
    insert into public.commerce_fulfillments(order_id, source, status)
    values (v_payment.order_id, 'supplier', 'required')
    on conflict (order_id) do nothing;
  end if;

  return jsonb_build_object('state', 'processed', 'reconciled', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
end;
$$;

-- checkout.session.expired and checkout.session.async_payment_failed end the session
-- without payment, so the pending checkout is closed (#153).
create or replace function private.commerce_stripe_checkout_closed(p_event_id text, p_occurred_at timestamptz, p_session jsonb)
returns jsonb
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_session_id text := private.commerce_json_text(p_session, 'id');
  v_payment public.commerce_payments%rowtype;
begin
  if v_session_id is null then
    raise exception using errcode = '22023', message = 'Checkout event has no session id';
  end if;

  select * into v_payment from public.commerce_payments
  where provider = 'stripe' and provider_checkout_session_id = v_session_id
  for update;
  if not found then
    return jsonb_build_object('state', 'ignored', 'reconciled', false);
  end if;
  perform 1 from public.commerce_orders where id = v_payment.order_id for update;

  if v_payment.status not in ('pending', 'processing', 'failed') then
    return jsonb_build_object('state', 'processed', 'reconciled', false, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;

  update public.commerce_payments
  set provider_event_id = p_event_id,
      provider_event_created_at = greatest(coalesce(provider_event_created_at, p_occurred_at), p_occurred_at),
      verified = true,
      status = 'cancelled'
  where id = v_payment.id;

  update public.commerce_orders
  set status = 'cancelled', cancelled_at = coalesce(cancelled_at, p_occurred_at)
  where id = v_payment.order_id and status = 'pending_payment';

  return jsonb_build_object('state', 'processed', 'reconciled', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
end;
$$;

-- payment_intent.payment_failed records the failed attempt but keeps the order open:
-- Checkout lets the buyer retry with another method in the same session (#144).
create or replace function private.commerce_stripe_payment_failed(p_event_id text, p_occurred_at timestamptz, p_intent jsonb)
returns jsonb
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_intent text := private.commerce_json_text(p_intent, 'id');
  v_order_ref text := p_intent #>> '{metadata,order_id}';
  v_payment public.commerce_payments%rowtype;
begin
  if v_intent is null then
    raise exception using errcode = '22023', message = 'Payment failure event has no PaymentIntent id';
  end if;
  if v_order_ref is not null and v_order_ref !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    v_order_ref := null;
  end if;

  select * into v_payment from public.commerce_payments
  where provider = 'stripe'
    and (provider_payment_intent_id = v_intent
      or (v_order_ref is not null and order_id = v_order_ref::uuid and provider_payment_intent_id is null))
  for update;

  if not found then
    return jsonb_build_object('state', 'ignored', 'reconciled', false);
  end if;

  if v_payment.status in ('pending', 'processing')
    and (v_payment.provider_event_created_at is null or v_payment.provider_event_created_at <= p_occurred_at) then
    update public.commerce_payments
    set provider_event_id = p_event_id,
        provider_event_created_at = p_occurred_at,
        provider_payment_intent_id = v_intent,
        verified = true,
        status = 'failed'
    where id = v_payment.id;
  end if;

  return jsonb_build_object('state', 'processed', 'reconciled', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
end;
$$;

-- Locks and returns the Stripe payment a refund belongs to. Raises no_data_found
-- (retryable) while the payment is not yet known as captured: Stripe does not
-- order deliveries across event types.
create or replace function private.commerce_stripe_refund_target(p_intent text)
returns public.commerce_payments
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_payment public.commerce_payments%rowtype;
begin
  if p_intent is null then
    raise exception using errcode = '22023', message = 'Refund event has no PaymentIntent id';
  end if;
  select * into v_payment from public.commerce_payments
  where provider = 'stripe' and provider_payment_intent_id = p_intent
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Payment record not found for refunded PaymentIntent';
  end if;
  if v_payment.status not in ('succeeded', 'partially_refunded', 'refunded')
    and not exists (select 1 from public.commerce_payment_reviews r where r.payment_id = v_payment.id and r.status = 'open') then
    raise exception using errcode = 'P0002', message = 'Refunded payment has not been reconciled as captured yet';
  end if;
  return v_payment;
end;
$$;

-- Applies one Stripe Refund object, keyed by its refund id. The caller holds the
-- payment row lock, which serializes every refund of one payment.
create or replace function private.commerce_stripe_apply_refund(
  p_event_id text,
  p_occurred_at timestamptz,
  p_payment public.commerce_payments,
  p_refund jsonb
) returns jsonb
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_refund_id text := private.commerce_json_text(p_refund, 'id');
  v_amount bigint := private.commerce_json_minor_amount(p_refund -> 'amount');
  v_currency text := private.commerce_json_text(p_refund, 'currency');
  v_provider_status text := private.commerce_json_text(p_refund, 'status');
  v_status text;
  v_existing public.commerce_refunds%rowtype;
  v_exposure bigint;
  v_received jsonb;
begin
  if v_refund_id is null or v_refund_id like 'evt\_%' or v_amount is null or v_amount <= 0 then
    raise exception using errcode = '22023', message = 'Invalid Stripe refund object';
  end if;
  v_status := case v_provider_status
    when 'succeeded' then 'succeeded'
    when 'pending' then 'pending'
    when 'requires_action' then 'pending'
    when 'failed' then 'failed'
    when 'canceled' then 'cancelled'
  end;
  if v_status is null then
    raise exception using errcode = '22023', message = 'Unknown Stripe refund status';
  end if;

  v_received := jsonb_build_object('refund_id', v_refund_id, 'amount', p_refund -> 'amount',
    'currency', p_refund -> 'currency', 'status', v_provider_status);

  if v_currency is null or lower(v_currency) <> lower(p_payment.currency) then
    perform private.commerce_open_payment_review('refund_currency_mismatch', p_event_id, p_payment.order_id, p_payment.id, v_refund_id,
      jsonb_build_object('currency', upper(p_payment.currency)), v_received);
    return jsonb_build_object('refund_id', v_refund_id, 'review', true);
  end if;

  select * into v_existing from public.commerce_refunds
  where provider = 'stripe' and provider_refund_id = v_refund_id
  for update;

  if found then
    if v_existing.payment_id is distinct from p_payment.id or v_existing.amount <> v_amount then
      perform private.commerce_open_payment_review('refund_amount_changed', p_event_id, p_payment.order_id, p_payment.id, v_refund_id,
        jsonb_build_object('payment_id', v_existing.payment_id, 'amount', v_existing.amount), v_received);
      return jsonb_build_object('refund_id', v_refund_id, 'review', true);
    end if;
    -- Stripe event created times share seconds and do not order deliveries, so refund
    -- state only moves forward: pending to any state, succeeded to failed or cancelled.
    if v_existing.status = v_status
      or not (v_existing.status = 'pending' or (v_existing.status = 'succeeded' and v_status in ('failed', 'cancelled'))) then
      update public.commerce_refunds
      set provider_event_created_at = greatest(coalesce(provider_event_created_at, p_occurred_at), p_occurred_at)
      where id = v_existing.id;
      return jsonb_build_object('refund_id', v_refund_id, 'unchanged', true);
    end if;

    update public.commerce_refunds
    set status = v_status, provider_event_created_at = p_occurred_at
    where id = v_existing.id;

    if v_existing.status = 'succeeded' and v_status in ('failed', 'cancelled') then
      -- Money came back to the merchant after a recorded refund. The cumulative
      -- watermark never decreases automatically; an operator reconciles it.
      perform private.commerce_open_payment_review('refund_reversed', p_event_id, p_payment.order_id, p_payment.id, v_refund_id,
        jsonb_build_object('status', v_existing.status), v_received);
      return jsonb_build_object('refund_id', v_refund_id, 'review', true);
    end if;
    return jsonb_build_object('refund_id', v_refund_id, 'applied', true);
  end if;

  if v_status in ('pending', 'succeeded') then
    select coalesce(sum(amount), 0) into v_exposure from public.commerce_refunds
    where payment_id = p_payment.id and status in ('pending', 'succeeded') and provider_refund_id not like 'evt\_%';
    if v_exposure + v_amount > p_payment.amount then
      perform private.commerce_open_payment_review('refund_exceeds_capture', p_event_id, p_payment.order_id, p_payment.id, v_refund_id,
        jsonb_build_object('captured', p_payment.amount, 'already_refunded', v_exposure), v_received);
      return jsonb_build_object('refund_id', v_refund_id, 'review', true);
    end if;
  end if;

  insert into public.commerce_refunds(order_id, payment_id, provider, provider_refund_id, amount, currency, reason, status, provider_event_created_at)
  values (p_payment.order_id, p_payment.id, 'stripe', v_refund_id, v_amount::integer, p_payment.currency,
    left(private.commerce_json_text(p_refund, 'reason'), 200), v_status, p_occurred_at);
  return jsonb_build_object('refund_id', v_refund_id, 'applied', true);
end;
$$;

-- Recomputes cumulative refunded money for a locked payment and reconciles the order
-- and fulfillment when it becomes fully refunded.
create or replace function private.commerce_stripe_settle_refunds(
  p_event_id text,
  p_occurred_at timestamptz,
  p_payment public.commerce_payments,
  p_charge_watermark bigint
) returns boolean
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_succeeded bigint;
  v_total bigint;
  v_order_status text;
  v_fulfillment public.commerce_fulfillments%rowtype;
  v_has_fulfillment boolean;
  v_context jsonb;
  v_review boolean := false;
begin
  if p_payment.status not in ('succeeded', 'partially_refunded', 'refunded') then
    -- Refund of a payment that was never applied (it has an open review): recorded only.
    return false;
  end if;

  select coalesce(sum(amount), 0) into v_succeeded from public.commerce_refunds
  where payment_id = p_payment.id and status = 'succeeded' and provider_refund_id not like 'evt\_%';
  v_total := greatest(coalesce(p_payment.provider_amount_refunded, 0), v_succeeded, coalesce(p_charge_watermark, 0));

  if v_total > p_payment.amount then
    perform private.commerce_open_payment_review('refund_exceeds_capture', p_event_id, p_payment.order_id, p_payment.id, null,
      jsonb_build_object('captured', p_payment.amount), jsonb_build_object('refunded', v_total));
    return true;
  end if;
  if v_total = 0 then
    return false;
  end if;

  update public.commerce_payments
  set provider_event_id = p_event_id,
      provider_event_created_at = greatest(coalesce(provider_event_created_at, p_occurred_at), p_occurred_at),
      provider_amount_refunded = v_total::integer,
      status = case when v_total >= amount then 'refunded' else 'partially_refunded' end,
      verified = true
  where id = p_payment.id;

  -- Fulfillment reconciliation runs once, on the transition to fully refunded.
  if v_total < p_payment.amount or p_payment.status = 'refunded' then
    return false;
  end if;

  select status into v_order_status from public.commerce_orders where id = p_payment.order_id for update;
  select * into v_fulfillment from public.commerce_fulfillments where order_id = p_payment.order_id for update;
  v_has_fulfillment := found;
  v_context := jsonb_build_object('order_status', v_order_status, 'fulfillment_status', v_fulfillment.status,
    'captured', p_payment.amount, 'refunded', v_total);

  if v_order_status in ('fulfilled', 'delivered')
    or (v_has_fulfillment and v_fulfillment.status in ('shipped', 'delivered')) then
    -- Goods left the building: open a return/refund review, never rewrite shipped state.
    perform private.commerce_open_payment_review('refund_after_shipment', p_event_id, p_payment.order_id, p_payment.id, null, v_context, '{}');
    return true;
  end if;

  if v_has_fulfillment and v_fulfillment.status in ('ordered', 'processing') then
    -- A supplier order may be in flight: hold it for an operator to stop.
    update public.commerce_fulfillments
    set hold_reason = coalesce(hold_reason, 'provider_full_refund'), held_at = coalesce(held_at, now())
    where id = v_fulfillment.id;
    perform private.commerce_open_payment_review('refund_hold_fulfillment', p_event_id, p_payment.order_id, p_payment.id, null, v_context, '{}');
    v_review := true;
  elsif v_has_fulfillment and v_fulfillment.status in ('required', 'reviewing', 'approved') then
    update public.commerce_fulfillments set status = 'cancelled' where id = v_fulfillment.id;
  end if;

  update public.commerce_orders
  set status = 'refunded'
  where id = p_payment.order_id and status in ('pending_payment', 'paid', 'fulfillment_required', 'cancelled');

  return v_review;
end;
$$;

-- refund.created, refund.updated, refund.failed, charge.refund.updated
create or replace function private.commerce_stripe_refund_event(p_event_id text, p_occurred_at timestamptz, p_refund jsonb)
returns jsonb
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_payment public.commerce_payments%rowtype;
  v_applied jsonb;
  v_review boolean;
begin
  v_payment := private.commerce_stripe_refund_target(private.commerce_json_text(p_refund, 'payment_intent'));
  v_applied := private.commerce_stripe_apply_refund(p_event_id, p_occurred_at, v_payment, p_refund);
  v_review := coalesce((v_applied ->> 'review')::boolean, false);
  if not v_review then
    v_review := private.commerce_stripe_settle_refunds(p_event_id, p_occurred_at, v_payment, null);
  end if;
  return jsonb_build_object('state', case when v_review then 'review' else 'processed' end,
    'reconciled', not coalesce((v_applied ->> 'review')::boolean, false), 'review', v_review,
    'order_id', v_payment.order_id, 'payment_id', v_payment.id);
end;
$$;

-- charge.refunded carries the cumulative amount_refunded and, on older API versions,
-- the refund list. Listed refunds are applied by refund id; the cumulative amount is a
-- monotonic watermark. No refund row is ever keyed by the event id.
create or replace function private.commerce_stripe_charge_refunded(p_event_id text, p_occurred_at timestamptz, p_charge jsonb)
returns jsonb
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_intent text := private.commerce_json_text(p_charge, 'payment_intent');
  v_amount bigint := private.commerce_json_minor_amount(p_charge -> 'amount');
  v_refunded bigint := private.commerce_json_minor_amount(p_charge -> 'amount_refunded');
  v_currency text := private.commerce_json_text(p_charge, 'currency');
  v_payment public.commerce_payments%rowtype;
  v_refund jsonb;
  v_applied jsonb;
  v_review boolean := false;
  v_expected jsonb;
  v_received jsonb;
begin
  if v_intent is null then
    return jsonb_build_object('state', 'ignored', 'reconciled', false);
  end if;
  v_payment := private.commerce_stripe_refund_target(v_intent);

  v_expected := jsonb_build_object('amount', v_payment.amount, 'currency', upper(v_payment.currency));
  v_received := jsonb_build_object('charge_id', p_charge -> 'id', 'amount', p_charge -> 'amount',
    'amount_refunded', p_charge -> 'amount_refunded', 'currency', p_charge -> 'currency');

  if v_currency is null or lower(v_currency) <> lower(v_payment.currency) then
    perform private.commerce_open_payment_review('refund_currency_mismatch', p_event_id, v_payment.order_id, v_payment.id, null, v_expected, v_received);
    return jsonb_build_object('state', 'review', 'reconciled', false, 'review', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;
  if v_amount is null or v_amount <> v_payment.amount or v_refunded is null then
    perform private.commerce_open_payment_review('refund_charge_mismatch', p_event_id, v_payment.order_id, v_payment.id, null, v_expected, v_received);
    return jsonb_build_object('state', 'review', 'reconciled', false, 'review', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;
  if v_refunded > v_payment.amount then
    perform private.commerce_open_payment_review('refund_exceeds_capture', p_event_id, v_payment.order_id, v_payment.id, null, v_expected, v_received);
    return jsonb_build_object('state', 'review', 'reconciled', false, 'review', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;

  if jsonb_typeof(p_charge #> '{refunds,data}') = 'array' then
    for v_refund in select value from jsonb_array_elements(p_charge #> '{refunds,data}') loop
      v_applied := private.commerce_stripe_apply_refund(p_event_id, p_occurred_at, v_payment,
        case when v_refund ? 'payment_intent' then v_refund else v_refund || jsonb_build_object('payment_intent', v_intent) end);
      v_review := v_review or coalesce((v_applied ->> 'review')::boolean, false);
    end loop;
  end if;

  if not v_review then
    v_review := private.commerce_stripe_settle_refunds(p_event_id, p_occurred_at, v_payment, v_refunded);
  end if;

  return jsonb_build_object('state', case when v_review then 'review' else 'processed' end,
    'reconciled', true, 'review', v_review, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
end;
$$;

create or replace function private.commerce_stripe_apply_event(p_event_id text, p_event_type text, p_occurred_at timestamptz, p_object jsonb)
returns jsonb
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  case p_event_type
    when 'checkout.session.completed', 'checkout.session.async_payment_succeeded' then
      return private.commerce_stripe_checkout_paid(p_event_id, p_occurred_at, p_object);
    when 'checkout.session.expired', 'checkout.session.async_payment_failed' then
      return private.commerce_stripe_checkout_closed(p_event_id, p_occurred_at, p_object);
    when 'payment_intent.payment_failed' then
      return private.commerce_stripe_payment_failed(p_event_id, p_occurred_at, p_object);
    when 'charge.refunded' then
      return private.commerce_stripe_charge_refunded(p_event_id, p_occurred_at, p_object);
    when 'refund.created', 'refund.updated', 'refund.failed', 'charge.refund.updated' then
      return private.commerce_stripe_refund_event(p_event_id, p_occurred_at, p_object);
    else
      return jsonb_build_object('state', 'ignored', 'reconciled', false);
  end case;
end;
$$;

-- Entry point. One call is one transaction: claim the ledger row (concurrent
-- deliveries of one event serialize on it), apply the event inside a savepoint, then
-- record the outcome. Terminal states answer duplicates; a failed attempt rolls back
-- every commerce write, commits attempts/last_error, and asks the caller to retry.
create or replace function public.process_stripe_webhook_event(p_event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  c_max_attempts constant integer := 8;
  v_event_id text;
  v_event_type text;
  v_created bigint;
  v_occurred_at timestamptz;
  v_object jsonb;
  v_hash text;
  v_ledger public.commerce_stripe_events%rowtype;
  v_result jsonb;
  v_state text;
  v_sqlstate text;
  v_message text;
  v_kind text;
begin
  if jsonb_typeof(p_event) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Invalid Stripe event envelope';
  end if;
  v_event_id := private.commerce_json_text(p_event, 'id');
  v_event_type := private.commerce_json_text(p_event, 'type');
  v_created := private.commerce_json_minor_amount(p_event -> 'created');
  v_object := p_event #> '{data,object}';
  if v_event_id is null or v_event_type is null or jsonb_typeof(v_object) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Invalid Stripe event envelope';
  end if;
  if v_created is null or v_created <= 0 then
    raise exception using errcode = '22023', message = 'Invalid Stripe event timestamp';
  end if;
  v_occurred_at := to_timestamp(v_created);
  -- Hash the immutable part of the event. pending_webhooks changes between deliveries.
  v_hash := encode(sha256(convert_to(jsonb_build_object(
    'id', p_event -> 'id', 'type', p_event -> 'type', 'created', p_event -> 'created',
    'livemode', p_event -> 'livemode', 'api_version', p_event -> 'api_version', 'data', p_event -> 'data')::text, 'UTF8')), 'hex');

  insert into public.commerce_stripe_events(event_id, event_type, event_created_at, payload_sha256, processing_state, attempts)
  values (v_event_id, v_event_type, v_occurred_at, v_hash, 'processing', 0)
  on conflict (event_id) do nothing;

  select * into v_ledger from public.commerce_stripe_events where event_id = v_event_id for update;

  if v_ledger.processing_state in ('processed', 'ignored', 'review') then
    return jsonb_build_object('received', true, 'duplicate', true, 'state', v_ledger.processing_state);
  end if;

  update public.commerce_stripe_events
  set attempts = attempts + 1, updated_at = now(), payload_sha256 = coalesce(payload_sha256, v_hash)
  where event_id = v_event_id
  returning * into v_ledger;

  if v_ledger.payload_sha256 <> v_hash or v_ledger.event_type <> v_event_type then
    perform private.commerce_open_payment_review('event_payload_mismatch', v_event_id, null, null, null,
      jsonb_build_object('payload_sha256', v_ledger.payload_sha256, 'event_type', v_ledger.event_type),
      jsonb_build_object('payload_sha256', v_hash, 'event_type', v_event_type));
    v_result := jsonb_build_object('state', 'review', 'reconciled', false, 'review', true);
  else
    begin
      v_result := private.commerce_stripe_apply_event(v_event_id, v_event_type, v_occurred_at, v_object);
    exception when others then
      get stacked diagnostics v_sqlstate = returned_sqlstate, v_message = message_text;
      if v_ledger.attempts < c_max_attempts then
        update public.commerce_stripe_events
        set processing_state = 'failed', last_error = left(v_sqlstate || ': ' || v_message, 500), updated_at = now()
        where event_id = v_event_id;
        return jsonb_build_object('received', true, 'retry', true, 'state', 'failed');
      end if;
      -- Stripe retries for days; after the attempt budget the event is parked for a human
      -- instead of failing until the endpoint is disabled.
      v_kind := case when v_sqlstate = 'P0002' then 'unmatched_provider_event' else 'unprocessable_provider_event' end;
      perform private.commerce_open_payment_review(v_kind, v_event_id, null, null, null,
        jsonb_build_object('max_attempts', c_max_attempts),
        jsonb_build_object('event_type', v_event_type, 'error', left(v_sqlstate || ': ' || v_message, 500)));
      v_result := jsonb_build_object('state', 'review', 'reconciled', false, 'review', true,
        'error', left(v_sqlstate || ': ' || v_message, 500));
    end;
  end if;

  v_state := v_result ->> 'state';
  update public.commerce_stripe_events
  set processing_state = v_state,
      last_error = v_result ->> 'error',
      result = v_result - 'state' - 'error',
      order_id = nullif(v_result ->> 'order_id', '')::uuid,
      payment_id = nullif(v_result ->> 'payment_id', '')::uuid,
      processed_at = now(),
      updated_at = now()
  where event_id = v_event_id;

  return jsonb_build_object('received', true, 'state', v_state,
    'reconciled', coalesce((v_result ->> 'reconciled')::boolean, false),
    'review', coalesce((v_result ->> 'review')::boolean, false));
end;
$$;

revoke all on function public.process_stripe_webhook_event(jsonb) from public, anon, authenticated;
grant execute on function public.process_stripe_webhook_event(jsonb) to service_role;

do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and (p.proname like 'commerce\_stripe\_%' or p.proname in (
      'commerce_open_payment_review', 'commerce_json_minor_amount', 'commerce_json_text'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
end $$;

comment on function public.process_stripe_webhook_event(jsonb) is
  'Payment event reconciliation entry point (Stripe). One transaction per event: ledger claim, '
  'payment/refund/order/fulfillment writes and review records commit together. Returns state '
  'processed|ignored|review (terminal, HTTP 200) or failed with retry=true (HTTP 5xx). Service-role only.';
