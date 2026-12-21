-- Forward-only correction: validate order identity and money BEFORE establishing
-- a Stripe binding. Preserve matching legacy/orphan recovery and late paid
-- reviewed orders (a verified identity is needed to attribute a later refund).
-- Do not rewrite historical ledger rows or repair ambiguous historical bindings.
-- Lock order remains ledger row -> payment -> order.

create or replace function private.commerce_stripe_checkout_paid(p_event_id text, p_occurred_at timestamptz, p_session jsonb)
returns jsonb
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_session_id text := private.commerce_json_text(p_session, 'id');
  v_metadata_ref text := private.commerce_json_text(p_session -> 'metadata', 'order_id');
  v_client_ref text := private.commerce_json_text(p_session, 'client_reference_id');
  v_attempt_ref text := private.commerce_json_text(p_session -> 'metadata', 'checkout_attempt_id');
  v_order_ref text := coalesce(v_metadata_ref, v_client_ref);
  v_intent text := private.commerce_json_text(p_session, 'payment_intent');
  v_amount bigint := private.commerce_json_minor_amount(p_session -> 'amount_total');
  v_currency text := private.commerce_json_text(p_session, 'currency');
  v_payment public.commerce_payments%rowtype;
  v_order public.commerce_orders%rowtype;
  v_expected jsonb;
  v_received jsonb;
  v_review_kind text;
  v_reason text;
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
    -- A session can complete before checkout persisted its id. Lock the order's
    -- unique Stripe payment even if it has a different binding; do not write yet.
    select * into v_payment from public.commerce_payments
    where provider = 'stripe' and order_id = v_order_ref::uuid
    for update;
  end if;

  if not found then
    if v_order_ref is null then
      return jsonb_build_object('state', 'ignored', 'reconciled', false);
    end if;
    raise exception using errcode = 'P0002', message = 'Payment record not found for checkout session';
  end if;

  select * into v_order from public.commerce_orders where id = v_payment.order_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Order record not found';
  end if;

  v_expected := jsonb_build_object('order_id', v_payment.order_id, 'checkout_attempt_id', v_order.checkout_attempt_id,
    'amount', v_payment.amount, 'currency', upper(v_payment.currency), 'order_amount', v_order.total_amount,
    'order_currency', upper(v_order.currency), 'checkout_session_id', v_payment.provider_checkout_session_id,
    'payment_intent_id', v_payment.provider_payment_intent_id);
  v_received := jsonb_build_object('order_id', v_order_ref, 'metadata_order_id', v_metadata_ref, 'client_reference_id', v_client_ref,
    'checkout_attempt_id', v_attempt_ref, 'amount_total', p_session -> 'amount_total',
    'currency', p_session -> 'currency', 'checkout_session_id', v_session_id, 'payment_intent_id', v_intent);

  -- A canonical checkout sends BOTH order references and the stored attempt ID.
  -- For pre-attempt historical orders, accept one matching order reference, but
  -- never accept contradictory supplied references or a malformed supplied value.
  if lower(v_order_ref) is distinct from v_payment.order_id::text
    or (v_metadata_ref is not null and lower(v_metadata_ref) is distinct from v_payment.order_id::text)
    or (v_client_ref is not null and lower(v_client_ref) is distinct from v_payment.order_id::text)
    or (coalesce(p_session #> '{metadata,order_id}', 'null'::jsonb) <> 'null'::jsonb and v_metadata_ref is null)
    or (coalesce(p_session -> 'client_reference_id', 'null'::jsonb) <> 'null'::jsonb and v_client_ref is null)
    or (v_order.checkout_attempt_id is not null and (
      v_metadata_ref is null or v_client_ref is null or lower(v_attempt_ref) is distinct from v_order.checkout_attempt_id::text))
  then
    v_review_kind := 'checkout_order_mismatch';
    v_reason := 'order_or_checkout_attempt_identity';
  elsif v_amount is null or v_amount <> v_payment.amount or v_amount <> v_order.total_amount then
    v_review_kind := 'checkout_amount_mismatch';
    v_reason := 'order_or_payment_amount';
  elsif v_currency is null or lower(v_currency) <> lower(v_payment.currency) or lower(v_currency) <> lower(v_order.currency) then
    v_review_kind := 'checkout_currency_mismatch';
    v_reason := 'order_or_payment_currency';
  elsif v_session_id !~ '^cs_[A-Za-z0-9_]+$' or v_intent is null or v_intent !~ '^pi_[A-Za-z0-9_]+$'
    or private.commerce_json_text(p_session, 'object') is distinct from 'checkout.session'
    or ((v_order.checkout_attempt_id is not null or p_session ? 'mode')
      and private.commerce_json_text(p_session, 'mode') is distinct from 'payment')
  then
    v_review_kind := 'unprocessable_provider_event';
    v_reason := 'invalid_checkout_provider_identity';
  elsif (v_payment.provider_checkout_session_id is not null and v_payment.provider_checkout_session_id <> v_session_id)
    or (v_payment.provider_payment_intent_id is not null and v_payment.provider_payment_intent_id <> v_intent)
    or exists (select 1 from public.commerce_payments
      where provider = 'stripe' and provider_payment_intent_id = v_intent and id <> v_payment.id)
  then
    v_review_kind := 'unprocessable_provider_event';
    v_reason := 'contradictory_provider_binding';
  end if;

  if v_review_kind is not null then
    perform private.commerce_open_payment_review(v_review_kind, p_event_id, v_payment.order_id, v_payment.id, null,
      v_expected, v_received || jsonb_build_object('reason', v_reason));
    return jsonb_build_object('state', 'review', 'reconciled', false, 'review', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;

  -- Identity and money now match. Establish missing identifiers only; the unique
  -- provider indexes also fence simultaneous attempts to bind one ID to two rows.
  -- Keep valid IDs even for a closed order so a real late charge can be refunded.
  if v_payment.provider_checkout_session_id is null or v_payment.provider_payment_intent_id is null then
    update public.commerce_payments
    set provider_checkout_session_id = coalesce(provider_checkout_session_id, v_session_id),
        provider_payment_intent_id = coalesce(provider_payment_intent_id, v_intent)
    where id = v_payment.id;
  end if;

  if v_payment.status = 'succeeded' then
    return jsonb_build_object('state', 'processed', 'reconciled', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;

  if v_payment.status in ('refunded', 'partially_refunded')
    and v_payment.provider_event_created_at is not null and p_occurred_at <= v_payment.provider_event_created_at then
    return jsonb_build_object('state', 'processed', 'reconciled', true, 'stale', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;

  if v_order.status in ('cancelled', 'refunded', 'returned')
    or v_payment.status in ('cancelled', 'refunded', 'partially_refunded') then
    perform private.commerce_open_payment_review('paid_order_not_payable', p_event_id, v_payment.order_id, v_payment.id, null,
      v_expected || jsonb_build_object('order_status', v_order.status, 'payment_status', v_payment.status), v_received);
    return jsonb_build_object('state', 'review', 'reconciled', false, 'review', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;

  update public.commerce_payments
  set provider_event_id = p_event_id,
      provider_event_created_at = greatest(coalesce(provider_event_created_at, p_occurred_at), p_occurred_at),
      verified = true,
      status = 'succeeded'
  where id = v_payment.id;

  if v_order.status in ('pending_payment', 'paid') then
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

-- A failed PaymentIntent event cannot prove its relationship to a Checkout Session.
-- A matching order/attempt and money can record the failed attempt, but NEVER
-- establish or replace a PaymentIntent binding. Only a verified paid session can
-- establish it. This also avoids poisoning an order with a failed orphan intent.
create or replace function private.commerce_stripe_payment_failed(p_event_id text, p_occurred_at timestamptz, p_intent jsonb)
returns jsonb
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_intent text := private.commerce_json_text(p_intent, 'id');
  v_order_ref text := private.commerce_json_text(p_intent -> 'metadata', 'order_id');
  v_attempt_ref text := private.commerce_json_text(p_intent -> 'metadata', 'checkout_attempt_id');
  v_amount bigint := private.commerce_json_minor_amount(p_intent -> 'amount');
  v_currency text := private.commerce_json_text(p_intent, 'currency');
  v_payment public.commerce_payments%rowtype;
  v_order public.commerce_orders%rowtype;
  v_expected jsonb;
  v_received jsonb;
  v_review_kind text;
  v_reason text;
begin
  if v_intent is null then
    raise exception using errcode = '22023', message = 'Payment failure event has no PaymentIntent id';
  end if;

  select * into v_payment from public.commerce_payments
  where provider = 'stripe' and provider_payment_intent_id = v_intent
  for update;

  if not found and v_order_ref ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    select * into v_payment from public.commerce_payments
    where provider = 'stripe' and order_id = v_order_ref::uuid
    for update;
  end if;

  if not found then
    return jsonb_build_object('state', 'ignored', 'reconciled', false);
  end if;

  select * into v_order from public.commerce_orders where id = v_payment.order_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Order record not found';
  end if;

  v_expected := jsonb_build_object('order_id', v_payment.order_id, 'checkout_attempt_id', v_order.checkout_attempt_id,
    'amount', v_payment.amount, 'currency', upper(v_payment.currency), 'order_amount', v_order.total_amount,
    'order_currency', upper(v_order.currency), 'payment_intent_id', v_payment.provider_payment_intent_id);
  v_received := jsonb_build_object('order_id', v_order_ref, 'checkout_attempt_id', v_attempt_ref,
    'amount', p_intent -> 'amount', 'currency', p_intent -> 'currency', 'payment_intent_id', v_intent);

  if v_payment.provider_payment_intent_id is not null and v_payment.provider_payment_intent_id <> v_intent then
    v_review_kind := 'unprocessable_provider_event';
    v_reason := 'contradictory_provider_binding';
  elsif v_order_ref is not null and lower(v_order_ref) is distinct from v_payment.order_id::text then
    v_review_kind := 'checkout_order_mismatch';
    v_reason := 'order_identity';
  elsif v_payment.status not in ('pending', 'processing')
    or (v_payment.provider_event_created_at is not null and v_payment.provider_event_created_at > p_occurred_at)
  then
    -- Known stale/terminal failure deliveries are harmless no-ops; do not create
    -- bindings or demand missing historical fields for a no-op.
    return jsonb_build_object('state', 'processed', 'reconciled', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  elsif lower(v_order_ref) is distinct from v_payment.order_id::text
    or (v_order.checkout_attempt_id is not null and lower(v_attempt_ref) is distinct from v_order.checkout_attempt_id::text)
  then
    v_review_kind := 'checkout_order_mismatch';
    v_reason := 'order_or_checkout_attempt_identity';
  elsif v_amount is null or v_amount <> v_payment.amount or v_amount <> v_order.total_amount then
    v_review_kind := 'checkout_amount_mismatch';
    v_reason := 'order_or_payment_amount';
  elsif v_currency is null or lower(v_currency) <> lower(v_payment.currency) or lower(v_currency) <> lower(v_order.currency) then
    v_review_kind := 'checkout_currency_mismatch';
    v_reason := 'order_or_payment_currency';
  elsif v_intent !~ '^pi_[A-Za-z0-9_]+$'
    or private.commerce_json_text(p_intent, 'object') is distinct from 'payment_intent'
  then
    v_review_kind := 'unprocessable_provider_event';
    v_reason := 'invalid_payment_intent_identity';
  end if;

  if v_review_kind is not null then
    perform private.commerce_open_payment_review(v_review_kind, p_event_id, v_payment.order_id, v_payment.id, null,
      v_expected, v_received || jsonb_build_object('reason', v_reason));
    return jsonb_build_object('state', 'review', 'reconciled', false, 'review', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;

  update public.commerce_payments
  set provider_event_id = p_event_id,
      provider_event_created_at = p_occurred_at,
      verified = true,
      status = 'failed'
  where id = v_payment.id;

  return jsonb_build_object('state', 'processed', 'reconciled', true, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
end;
$$;

-- Keep the same private invoker-only helper boundary. The public service-role
-- entry point remains the sole reconciliation command.
revoke all on function private.commerce_stripe_checkout_paid(text,timestamptz,jsonb) from public, anon, authenticated, service_role;
revoke all on function private.commerce_stripe_payment_failed(text,timestamptz,jsonb) from public, anon, authenticated, service_role;
