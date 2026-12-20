-- Durable payment event ledger, stable refund identity, payment review records and
-- fulfillment holds. Additive only.
--
-- Supersedes (without editing) the schema parts of:
--   20261120120000_stripe_webhook_event_ledger.sql  (#142 and #144 carry two different
--     versions of this file; either may have been applied by hand, so every object it
--     creates is re-asserted here with IF NOT EXISTS)
--
-- The reconciliation function itself is replaced in 20261207011000.

-- 1. Re-assert the columns and objects from both versions of 20261120120000.
alter table public.commerce_payments
  add column if not exists provider_event_created_at timestamptz;
alter table public.commerce_payments
  add column if not exists provider_amount_refunded integer not null default 0;

create table if not exists public.commerce_stripe_events (
  event_id text primary key,
  event_type text not null,
  event_created_at timestamptz not null,
  received_at timestamptz not null default now()
);
create index if not exists commerce_stripe_events_received_idx
  on public.commerce_stripe_events (received_at desc);
create unique index if not exists commerce_fulfillments_order_uidx
  on public.commerce_fulfillments (order_id);

-- 2. Payment event ledger. One row per provider event id (primary key). Rows that
--    existed before this migration were written only on success, so they are
--    backfilled as processed.
alter table public.commerce_stripe_events
  add column if not exists payload_sha256 text,
  add column if not exists processing_state text not null default 'processed',
  add column if not exists attempts integer not null default 1,
  add column if not exists last_error text,
  add column if not exists result jsonb,
  add column if not exists order_id uuid,
  add column if not exists payment_id uuid,
  add column if not exists processed_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

alter table public.commerce_stripe_events
  alter column processing_state set default 'processing',
  alter column attempts set default 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'commerce_stripe_events_state_check') then
    alter table public.commerce_stripe_events add constraint commerce_stripe_events_state_check
      check (processing_state in ('processing', 'processed', 'ignored', 'review', 'failed'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'commerce_stripe_events_attempts_check') then
    alter table public.commerce_stripe_events add constraint commerce_stripe_events_attempts_check
      check (attempts >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'commerce_stripe_events_hash_check') then
    alter table public.commerce_stripe_events add constraint commerce_stripe_events_hash_check
      check (payload_sha256 is null or payload_sha256 ~ '^[0-9a-f]{64}$');
  end if;
end $$;

create index if not exists commerce_stripe_events_retry_idx
  on public.commerce_stripe_events (updated_at)
  where processing_state in ('failed', 'review');

alter table public.commerce_stripe_events enable row level security;
revoke all on public.commerce_stripe_events from public, anon, authenticated;
grant select, insert, update on public.commerce_stripe_events to service_role;

comment on table public.commerce_stripe_events is
  'Durable payment event ledger (provider: Stripe). One row per provider event id. '
  'processing_state: processed, ignored and review are terminal; failed is retried on the next delivery; '
  'processing exists only inside the claiming transaction. The payload itself is not stored (it carries customer data); '
  'payload_sha256 detects a redelivery whose body differs. Service-role only.';

-- 3. Refund rows are keyed by the provider refund id (re_...). Rows written by the
--    pre-ledger webhook used the event id (evt_...) and are excluded from per-refund
--    accounting; provider_amount_refunded carries their cumulative effect.
alter table public.commerce_refunds
  add column if not exists provider_event_created_at timestamptz;

comment on column public.commerce_refunds.provider_refund_id is
  'Stable provider refund id (Stripe re_...). Never an event id. Rows with evt_ prefixes are SUPERSEDED pre-ledger records.';
comment on column public.commerce_payments.provider_amount_refunded is
  'Cumulative refunded amount in minor units: max(provider charge amount_refunded watermark, sum of succeeded refunds keyed by refund id). Never exceeds amount.';

-- 4. Human review records for payment events the database refuses to apply.
create table if not exists public.commerce_payment_reviews (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in (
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
    'unprocessable_provider_event'
  )),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  provider text not null default 'stripe',
  provider_event_id text not null,
  order_id uuid references public.commerce_orders(id) on delete restrict,
  payment_id uuid references public.commerce_payments(id) on delete restrict,
  provider_refund_id text,
  expected jsonb not null default '{}'::jsonb,
  received jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  resolution_note text,
  updated_at timestamptz not null default now(),
  unique (provider, provider_event_id, kind)
);

create index if not exists commerce_payment_reviews_open_idx
  on public.commerce_payment_reviews (created_at desc) where status = 'open';
create index if not exists commerce_payment_reviews_order_idx
  on public.commerce_payment_reviews (order_id);

drop trigger if exists commerce_payment_reviews_updated_at on public.commerce_payment_reviews;
create trigger commerce_payment_reviews_updated_at before update on public.commerce_payment_reviews
  for each row execute function private.commerce_touch_updated_at();

alter table public.commerce_payment_reviews enable row level security;
revoke all on public.commerce_payment_reviews from public, anon, authenticated;
grant select, insert, update on public.commerce_payment_reviews to service_role;
-- Platform operators may read the queue; decisions go through a governed server command (PLANNED).
grant select on public.commerce_payment_reviews to authenticated;
drop policy if exists commerce_payment_reviews_operator_read on public.commerce_payment_reviews;
create policy commerce_payment_reviews_operator_read on public.commerce_payment_reviews
  for select to authenticated using (private.is_platform_operator((select auth.uid())));

comment on table public.commerce_payment_reviews is
  'Human review queue for provider payment events that were recorded but not applied '
  '(money disagreement, refund over capture, refund after shipment, unmatched events). '
  'Creating a review never marks an order paid or mutates shipped fulfillment.';

-- 5. Fulfillment hold. A refund that lands after the supplier order was placed but
--    before shipment holds the fulfillment for an operator instead of cancelling it.
alter table public.commerce_fulfillments
  add column if not exists hold_reason text,
  add column if not exists held_at timestamptz;

comment on column public.commerce_fulfillments.hold_reason is
  'Set when a provider refund requires an operator to stop an in-flight fulfillment. Null means not held.';
