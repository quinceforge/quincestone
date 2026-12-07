# Shop payment architecture

**Status:** IMPLEMENTED in source on `owenshenry/payment-reconciliation`. Not DEPLOYED, not VERIFIED against the canonical `quincestone` project (provider access is BLOCKED, see the [execution register](../audit/2026-12-05-ecosystem-execution-register.md)). Migration-replay, SQL and concurrency tests run in CI against a disposable local Supabase Postgres only.

Stripe owns provider payment state. Supabase owns the canonical order, payment reconciliation, refund, fulfillment and review records. The browser return from Checkout (`success_url`) is never evidence of payment.

## Flow

```mermaid
flowchart LR
  S["Stripe event"] --> H["Shop webhook /api/commerce-webhook"]
  H -->|"bad signature, stale timestamp, bad envelope"| R400["400, no database call"]
  H -->|"one RPC"| F["process_stripe_webhook_event"]
  F --> L["Ledger row claim"]
  L -->|"processed, ignored, review"| D["200 duplicate"]
  L -->|"new or failed"| A["Apply inside savepoint"]
  A -->|"ok"| T["Commit writes and terminal state, 200"]
  A -->|"error"| X["Roll back writes, commit attempt and last_error, 500"]
```

The handler (`apps/shop/api/commerce-webhook.ts`) verifies the `Stripe-Signature` header (any `v1`, five minute tolerance, constant-time compare), validates the envelope, then makes exactly one database call: `public.process_stripe_webhook_event(jsonb)`, executable by `service_role` only. It answers 200 only for a terminal committed outcome and 5xx for a database error or a `retry` result, so Stripe redelivers.

## Payment event ledger

`public.commerce_stripe_events`, one row per provider event id (primary key):

| Column | Meaning |
|---|---|
| `event_id`, `event_type`, `event_created_at` | Provider identity of the event |
| `payload_sha256` | SHA-256 of the immutable event fields (`pending_webhooks` excluded); a failed event redelivered with a different body is parked for review, never applied |
| `processing_state` | `processing` (only inside the claiming transaction), `processed`, `ignored`, `review` (terminal), `failed` (retried on next delivery) |
| `attempts`, `last_error` | Durable attempt count and last SQLSTATE/message; after 8 failed attempts the event becomes an `unmatched_provider_event` or `unprocessable_provider_event` review instead of failing until Stripe disables the endpoint |
| `order_id`, `payment_id`, `result`, `processed_at` | Outcome evidence |

Concurrent deliveries of one event serialize on the ledger row. Lock order everywhere is ledger row, payment, refund, order, fulfillment, so different events for one payment cannot deadlock. Customer data from the payload is not stored.

## States

| Event | Effect |
|---|---|
| `checkout.session.completed` / `async_payment_succeeded`, `payment_status=paid`, amount, currency and order match | payment `succeeded`, order `pending_payment`/`paid` to `fulfillment_required`, one fulfillment `required` |
| same, unpaid | no change (delayed method; the async event follows) |
| same, amount, currency or order reference disagree (including missing, null, string or fractional amount) | `commerce_payment_reviews` record, ledger `review`, payment and order unchanged |
| same, order cancelled/refunded/returned or payment closed | `paid_order_not_payable` review, nothing reopened |
| `checkout.session.expired` / `async_payment_failed` | pending payment `cancelled`, `pending_payment` order `cancelled` |
| `payment_intent.payment_failed` | pending payment `failed`; order stays open because Checkout lets the buyer retry |
| `refund.created` / `refund.updated` / `refund.failed` / `charge.refund.updated` | refund row keyed by Stripe refund id; status moves forward only (pending to any, succeeded to failed/cancelled opens `refund_reversed`) |
| `charge.refunded` | charge money checked against the payment; listed refunds applied by id; `amount_refunded` raises the cumulative watermark |
| refund before its payment is captured | retryable (5xx) until the paid event is applied |
| `charge.dispute.created` / `updated` / `closed` / `funds_withdrawn` / `funds_reinstated` | dispute row keyed by Stripe dispute id (see [Disputes](#disputes)); payment and order unchanged |

Cumulative refunds: `commerce_payments.provider_amount_refunded = max(watermark, sum of succeeded refunds keyed by refund id)`. A new refund is accepted only if pending plus succeeded refunds stay within the captured amount; otherwise it becomes a `refund_exceeds_capture` review. Partial refunds set `partially_refunded`; reaching the captured amount sets `refunded`.

Fulfillment after a full refund (runs once, on the transition to `refunded`):

| Fulfillment state | Effect |
|---|---|
| none, `required`, `reviewing`, `approved` | fulfillment `cancelled`, order `refunded` |
| `ordered`, `processing` | fulfillment keeps its state with `hold_reason`/`held_at`, `refund_hold_fulfillment` review, order `refunded` |
| `shipped`, `delivered` or order `fulfilled`/`delivered` | no order or fulfillment change, `refund_after_shipment` review for return/refund handling |

Review records (`commerce_payment_reviews`) are service-role writable and readable by platform operators only. An Admin queue and a governed resolve command are PLANNED.

## Disputes

`public.commerce_disputes` (`20261207140000_payment_disputes.sql`) records Stripe disputes and inquiries against the canonical payment and order, one row per Stripe dispute id. Stripe stays authoritative for the dispute, its evidence and its outcome: evidence is submitted in Stripe, and nothing here accepts a dispute, issues a refund or changes a payment amount.

| Situation | Effect |
|---|---|
| First event seen for a dispute | row created; `dispute_opened` review; unshipped fulfillment (`required` to `processing`) gets `hold_reason = 'provider_dispute'` unless the first status seen is already favourable (`won`, `warning_closed`, `prevented`); shipped goods untouched |
| Currency differs from the payment, amount missing or above the captured amount | `dispute_money_mismatch` review, no dispute row |
| Status becomes `lost` | `dispute_lost` review (the operator decides the order's commercial outcome) |
| `funds_withdrawn` / `funds_reinstated` | first occurrence time recorded |
| Payment not yet captured or unknown | retryable (5xx), then parked as `unmatched_provider_event` after the attempt budget |

Stripe does not order deliveries, so status moves by phase: an initial status (`warning_needs_response`, `warning_under_review`, `needs_response`, `under_review`) never overwrites a decided one (`won`, `lost`, `warning_closed`, `prevented`) or an appeal (`appeal_needs_response`, `appeal_under_review`). An appeal reopens only a `lost` dispute and only from a later event; the appeal decision closes it again. One decided status arriving over a different one without an appeal opens `dispute_outcome_changed` and keeps the first. Holds are released by an operator; an Admin dispute queue is PLANNED.

Tests: `supabase/tests/stripe_dispute_reconciliation.sql` (lifecycle, appeal, shipped goods, out-of-order close, money mismatch, retryable failure, operator-only visibility) and `supabase/tests/concurrency/payment_dispute_eight_events` (eight different events for one new dispute at once).

The Stripe webhook endpoint must subscribe to the five `charge.dispute.*` events. That is provider configuration on the canonical Quincestone Stripe account, which is not accessible yet (BLOCKED).

## Provenance

| Part | Source |
|---|---|
| Transactional event claim, payment/order row locks, fulfillment uniqueness, retryable rollback, cumulative refund watermark, PaymentIntent metadata on checkout, failed attempt keeps order open | #144 `fix/stripe-webhook-transactional-rpc` (merged unchanged) |
| Required amount/currency, refund money tied to the payment, terminal manual review for not-payable orders, envelope validation, handler review status | #158 `fix/stripe-atomic-contract-validation` (merged unchanged) |
| Stable Stripe refund ids, session expiry and async failure close the checkout, service-role catalogue and audit grants (`20261205090000`) | #153 `owenshenry/shop-commerce-integrity` (ported into SQL) |
| Multiple `v1` signatures, 5xx on failure, stale-failure guard, one fulfillment per order, execute-action caller authorization | #142 `fix/phase-1-security-transaction-integrity` (already contained in #144's history) |
| Ledger hash/state/attempts/last error, money mismatch reviews, refund-over-capture guard, fulfillment hold and after-shipment review, attempt budget, concurrency tests | this branch: `20261207010000`, `20261207011000`, `supabase/tests/concurrency/payment_*` |
| Migration-replay harness | #173 `owenshenry/db-migration-ci` |
| Dispute records, holds, phase-based dispute status, dispute reviews | `owenshenry/payment-disputes` (stacked on this branch): `20261207140000` |

## Superseded

Files are retained in history; none was edited.

| File | From | Superseded by |
|---|---|---|
| `apps/shop/api/commerce-webhook.ts` multi-call reconciliation (ledger written after separate writes) | #142 | #144 single RPC handler |
| `supabase/migrations/20261120120000_stripe_webhook_event_ledger.sql`, #142 version | #142 | #144 version of the same file; both re-asserted by `20261207010000` |
| `apps/shop/api/commerce-webhook.ts` `WebhookDependencies`, `processWebhookEvent`, `realWebhookDependencies` and the Stripe refund-list API call | #153 | `20261207011000` (refund ids come from refund events and `charge.refunds`) |
| `apps/shop/test/commerce-webhook.test.ts`, #153 version | #153 | #144/#158 handler tests plus the handler contract tests on this branch |
| `process_stripe_webhook_event` body in `20261121130000_stripe_webhook_atomic_reconciliation.sql` (refund keyed by event id, money mismatch retried forever) | #144/#158 | `20261207011000` |
| Refund rows whose `provider_refund_id` starts with `evt_` | main webhook and the #144/#158 function | excluded from per-refund sums; their effect is carried by `provider_amount_refunded` |

#153's Shop theme and hero lines (`apps/shop/src/app/layout.tsx`, `ShopElite.tsx`) are not payment architecture and were left to the homepage reconciliation (#155).

## Not covered

- No real payment, Stripe sandbox delivery or hosted database was used. Hosted migration state of `20261120120000`/`20261121130000` is unknown (BLOCKED on provider access); `20261207010000` is written to apply on either version or neither.
- Stripe does not order deliveries and `created` has one-second resolution, so decisions are state-based; `created` only separates a stale `payment_intent.payment_failed`, or a stale paid event arriving after its own refund, from a newer one.
- Partial captures and multi-charge PaymentIntents are not modelled. Dispute fees and balance transactions are not recorded; Stripe reporting remains the source for fees.
