-- Provider dispute (chargeback) reconciliation. Additive only.
--
-- Extends the payment event ledger from 20261207010000/20261207011000 with Stripe
-- dispute events. Stripe stays authoritative for the dispute, its evidence and its
-- outcome; Quincestone records the dispute against its canonical payment and order,
-- holds unshipped fulfillment and opens a human review. Nothing here submits evidence,
-- accepts a dispute, issues a refund or changes a payment amount.
--
-- Events: charge.dispute.created, charge.dispute.updated, charge.dispute.closed,
--         charge.dispute.funds_withdrawn, charge.dispute.funds_reinstated
-- Lock order (unchanged): ledger row, payment, dispute, order, fulfillment.

-- 1. Dispute records, keyed by the provider dispute id (dp_...).
create table if not exists public.commerce_disputes (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'stripe',
  provider_dispute_id text not null,
  payment_id uuid not null references public.commerce_payments(id) on delete restrict,
  order_id uuid not null references public.commerce_orders(id) on delete restrict,
  provider_charge_id text,
  amount integer not null check (amount > 0),
  currency text not null check (char_length(currency) = 3),
  reason text,
  status text not null check (status in (
    'warning_needs_response', 'warning_under_review', 'warning_closed',
    'needs_response', 'under_review', 'appeal_needs_response', 'appeal_under_review',
    'won', 'lost', 'prevented'
  )),
  evidence_due_by timestamptz,
  funds_withdrawn_at timestamptz,
  funds_reinstated_at timestamptz,
  closed_at timestamptz,
  provider_event_id text not null,
  provider_event_created_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_dispute_id)
);

create index if not exists commerce_disputes_payment_idx on public.commerce_disputes (payment_id);
create index if not exists commerce_disputes_open_idx on public.commerce_disputes (evidence_due_by)
  where status not in ('won', 'lost', 'warning_closed', 'prevented');

drop trigger if exists commerce_disputes_updated_at on public.commerce_disputes;
create trigger commerce_disputes_updated_at before update on public.commerce_disputes
  for each row execute function private.commerce_touch_updated_at();

alter table public.commerce_disputes enable row level security;
revoke all on public.commerce_disputes from public, anon, authenticated;
grant select, insert, update on public.commerce_disputes to service_role;
-- Platform operators may read disputes; responses are submitted in Stripe.
grant select on public.commerce_disputes to authenticated;
drop policy if exists commerce_disputes_operator_read on public.commerce_disputes;
create policy commerce_disputes_operator_read on public.commerce_disputes
  for select to authenticated using (private.is_platform_operator((select auth.uid())));

comment on table public.commerce_disputes is
  'Provider disputes (Stripe chargebacks and inquiries) recorded against the canonical payment and order. '
  'Stripe is authoritative for dispute status, evidence and outcome. Written only by process_stripe_webhook_event. '
  'A decided status (won, lost, warning_closed, prevented) never moves back to an initial status; '
  'only a later appeal reopens a lost dispute.';

-- 2. Review kinds for disputes, and the dispute a review refers to.
alter table public.commerce_payment_reviews
  add column if not exists provider_dispute_id text;

alter table public.commerce_payment_reviews drop constraint if exists commerce_payment_reviews_kind_check;
alter table public.commerce_payment_reviews add constraint commerce_payment_reviews_kind_check check (kind in (
  'checkout_amount_mismatch',
  'checkout_currency_mismatch',
  'checkout_order_mismatch',
  'paid_order_not_payable',
  'refund_currency_mismatch',
  'refund_charge_mismatch',
  'refund_exceeds_capture',
  'refund_amount_changed',
  'refund_reversed',
  'refund_hold_fulfillment',
  'refund_after_shipment',
  'event_payload_mismatch',
  'unmatched_provider_event',
  'unprocessable_provider_event',
  'dispute_opened',
  'dispute_lost',
  'dispute_money_mismatch',
  'dispute_outcome_changed'
));

-- 3. Apply one Stripe Dispute object.
create or replace function private.commerce_stripe_dispute_event(
  p_event_id text,
  p_event_type text,
  p_occurred_at timestamptz,
  p_dispute jsonb
) returns jsonb
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
declare
  c_initial constant text[] := array['warning_needs_response', 'warning_under_review', 'needs_response', 'under_review'];
  c_appeal constant text[] := array['appeal_needs_response', 'appeal_under_review'];
  c_decided constant text[] := array['won', 'lost', 'warning_closed', 'prevented'];
  c_favourable constant text[] := array['won', 'warning_closed', 'prevented'];
  v_dispute_id text := private.commerce_json_text(p_dispute, 'id');
  v_status text := private.commerce_json_text(p_dispute, 'status');
  v_amount bigint := private.commerce_json_minor_amount(p_dispute -> 'amount');
  v_currency text := private.commerce_json_text(p_dispute, 'currency');
  v_due bigint := private.commerce_json_minor_amount(p_dispute #> '{evidence_details,due_by}');
  v_payment public.commerce_payments%rowtype;
  v_existing public.commerce_disputes%rowtype;
  v_had_existing boolean;
  v_next_status text;
  v_fulfillment public.commerce_fulfillments%rowtype;
  v_has_fulfillment boolean;
  v_context jsonb;
  v_received jsonb;
  v_review boolean := false;
begin
  if v_dispute_id is null or v_status is null or not (v_status = any(c_initial || c_appeal || c_decided)) then
    raise exception using errcode = '22023', message = 'Dispute event has no id or an unknown status';
  end if;

  -- Same target as refunds: lock the captured Stripe payment, or retry until it is known.
  v_payment := private.commerce_stripe_refund_target(private.commerce_json_text(p_dispute, 'payment_intent'));

  v_received := jsonb_build_object('dispute_id', v_dispute_id, 'status', v_status, 'amount', p_dispute -> 'amount',
    'currency', p_dispute -> 'currency', 'reason', p_dispute -> 'reason', 'charge_id', p_dispute -> 'charge');

  if v_currency is null or lower(v_currency) <> lower(v_payment.currency)
    or v_amount is null or v_amount <= 0 or v_amount > v_payment.amount then
    perform private.commerce_open_payment_review('dispute_money_mismatch', p_event_id, v_payment.order_id, v_payment.id, null,
      jsonb_build_object('amount', v_payment.amount, 'currency', upper(v_payment.currency)), v_received);
    update public.commerce_payment_reviews set provider_dispute_id = v_dispute_id
    where provider = 'stripe' and provider_event_id = p_event_id and kind = 'dispute_money_mismatch';
    return jsonb_build_object('state', 'review', 'reconciled', false, 'review', true,
      'order_id', v_payment.order_id, 'payment_id', v_payment.id);
  end if;

  select * into v_existing from public.commerce_disputes
  where provider = 'stripe' and provider_dispute_id = v_dispute_id
  for update;
  v_had_existing := found;

  -- Stripe does not order deliveries, so status moves by phase, not by arrival:
  --   initial -> decided or appeal; appeal -> decided; lost -> appeal (a later appeal).
  -- A late initial event never reopens anything. A decided status never changes into a
  -- different decided status without an appeal in between; that is a human decision.
  -- lost -> appeal is the one transition that compares event times: an appeal is filed
  -- days after the loss, so it cannot be confused with a redelivered earlier appeal.
  v_next_status := v_status;
  if v_had_existing then
    if v_status = any(c_initial) and not (v_existing.status = any(c_initial)) then
      v_next_status := v_existing.status;
    elsif v_status = any(c_appeal) and v_existing.status = any(c_decided)
      and not (v_existing.status = 'lost' and p_occurred_at > v_existing.provider_event_created_at) then
      v_next_status := v_existing.status;
    elsif v_status = any(c_decided) and v_existing.status = any(c_decided) and v_status <> v_existing.status then
      perform private.commerce_open_payment_review('dispute_outcome_changed', p_event_id, v_payment.order_id, v_payment.id, null,
        jsonb_build_object('status', v_existing.status), v_received);
      v_next_status := v_existing.status;
      v_review := true;
    end if;
  end if;

  insert into public.commerce_disputes as d (
    provider_dispute_id, payment_id, order_id, provider_charge_id, amount, currency, reason, status,
    evidence_due_by, funds_withdrawn_at, funds_reinstated_at, closed_at, provider_event_id, provider_event_created_at)
  values (
    v_dispute_id, v_payment.id, v_payment.order_id, private.commerce_json_text(p_dispute, 'charge'), v_amount::integer,
    upper(v_currency), private.commerce_json_text(p_dispute, 'reason'), v_next_status,
    case when v_due > 0 then to_timestamp(v_due) end,
    case when p_event_type = 'charge.dispute.funds_withdrawn' then p_occurred_at end,
    case when p_event_type = 'charge.dispute.funds_reinstated' then p_occurred_at end,
    case when v_next_status = any(c_decided) then p_occurred_at end,
    p_event_id, p_occurred_at)
  on conflict (provider, provider_dispute_id) do update set
    status = excluded.status,
    amount = case when excluded.provider_event_created_at >= d.provider_event_created_at then excluded.amount else d.amount end,
    reason = coalesce(excluded.reason, d.reason),
    evidence_due_by = coalesce(excluded.evidence_due_by, d.evidence_due_by),
    funds_withdrawn_at = coalesce(d.funds_withdrawn_at, excluded.funds_withdrawn_at),
    funds_reinstated_at = coalesce(d.funds_reinstated_at, excluded.funds_reinstated_at),
    closed_at = case when excluded.status = any(c_decided) then coalesce(d.closed_at, excluded.closed_at) end,
    provider_event_id = excluded.provider_event_id,
    provider_event_created_at = case when excluded.status <> d.status then excluded.provider_event_created_at
      else greatest(d.provider_event_created_at, excluded.provider_event_created_at) end;

  -- First sighting: an operator must know, and goods that have not left must not ship
  -- until the operator decides. Shipped goods are untouched; the review covers evidence.
  if not v_had_existing then
    select * into v_fulfillment from public.commerce_fulfillments where order_id = v_payment.order_id for update;
    v_has_fulfillment := found;
    v_context := jsonb_build_object('fulfillment_status', v_fulfillment.status,
      'evidence_due_by', case when v_due > 0 then to_timestamp(v_due) end);
    if v_has_fulfillment and not (v_next_status = any(c_favourable))
      and v_fulfillment.status in ('required', 'reviewing', 'approved', 'ordered', 'processing') then
      update public.commerce_fulfillments
      set hold_reason = coalesce(hold_reason, 'provider_dispute'), held_at = coalesce(held_at, now())
      where id = v_fulfillment.id;
      v_context := v_context || jsonb_build_object('fulfillment_held', true);
    end if;
    perform private.commerce_open_payment_review('dispute_opened', p_event_id, v_payment.order_id, v_payment.id, null, v_context, v_received);
    v_review := true;
  end if;

  if v_next_status = 'lost' and (not v_had_existing or v_existing.status <> 'lost') then
    perform private.commerce_open_payment_review('dispute_lost', p_event_id, v_payment.order_id, v_payment.id, null,
      jsonb_build_object('amount', v_payment.amount, 'currency', upper(v_payment.currency)), v_received);
    v_review := true;
  end if;

  update public.commerce_payment_reviews set provider_dispute_id = v_dispute_id
  where provider = 'stripe' and provider_event_id = p_event_id and provider_dispute_id is null
    and kind in ('dispute_opened', 'dispute_lost', 'dispute_outcome_changed');

  return jsonb_build_object('state', case when v_review then 'review' else 'processed' end,
    'reconciled', true, 'review', v_review, 'order_id', v_payment.order_id, 'payment_id', v_payment.id);
end;
$$;

-- 4. Dispatcher: unchanged branches from 20261207011000 plus disputes.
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
    when 'charge.dispute.created', 'charge.dispute.updated', 'charge.dispute.closed',
      'charge.dispute.funds_withdrawn', 'charge.dispute.funds_reinstated' then
      return private.commerce_stripe_dispute_event(p_event_id, p_event_type, p_occurred_at, p_object);
    else
      return jsonb_build_object('state', 'ignored', 'reconciled', false);
  end case;
end;
$$;

-- Private helpers are reachable only through the service-role ledger entry point.
revoke all on function private.commerce_stripe_dispute_event(text, text, timestamptz, jsonb) from public, anon, authenticated, service_role;
revoke all on function private.commerce_stripe_apply_event(text, text, timestamptz, jsonb) from public, anon, authenticated, service_role;
