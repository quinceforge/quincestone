# Reference engineering: payments

Public documentation and open-source code studied for the Shop payment reconciliation (see [payment architecture](../commerce/payment-architecture.md)). Retrieved 2026-12-06. No proprietary code, branding or infrastructure was copied or added.

## Stripe webhooks

### Source and evidence
https://docs.stripe.com/webhooks (sections "Event delivery behaviors", "Handle duplicate events", "Verify events are sent from Stripe", "Preventing replay attacks").

### Observed architecture or workflow
Stripe retries non-2xx deliveries for up to three days in live mode (three times over a few hours in a sandbox). It does not guarantee delivery order, `created` has one-second resolution and must not be used to order events or detect duplicates; event ids identify duplicates, and occasionally two distinct events describe one object change. The `Stripe-Signature` header carries `t` and one or more `v1` HMAC-SHA256 signatures (several during secret rotation); verification uses the raw body, a constant-time compare and a tolerance (library default five minutes); other entries must be ignored. A redirect (3xx) or 4xx/5xx counts as a failed delivery.

### Transferable principle
Make the event id the idempotency key, make every handler order-independent and state-based, verify the signature before parsing, and use the HTTP status as the retry signal: 2xx only after the effect is durable.

### Quincestone current implementation
`apps/shop/api/commerce-webhook.ts` verifies `t` plus any `v1` with a 300 second tolerance and `timingSafeEqual`, validates the envelope, and calls one RPC. `process_stripe_webhook_event` claims `commerce_stripe_events.event_id`, applies the event and returns `retry` on failure, which the handler maps to 500.

### Gap
main acknowledged partial failure, ignored database errors and had no durable event record. #144 added the claim but a failure left no trace (attempts, error) and a permanently failing event would retry until the endpoint is disabled. Ordering used `created` in places.

### Proposed correction
Ledger row with state, attempts and last error committed even when the event's writes roll back; an attempt budget that parks the event as a human review; state-based transitions (refund status only moves forward, paid is idempotent on payment state).

### Implementation evidence
`supabase/migrations/20261207010000_payment_event_ledger.sql` (ledger columns), `supabase/migrations/20261207011000_payment_reconciliation_rpc.sql` (`process_stripe_webhook_event`, savepoint, `c_max_attempts`), `apps/shop/api/commerce-webhook.ts`.

### Acceptance tests
`supabase/tests/stripe_webhook_atomicity.sql` sections B (duplicate with different `pending_webhooks`), E (rollback plus durable attempt, budget to review, changed body), H (refund before payment, forward-only refund state); `supabase/tests/concurrency/payment_same_event_eight_sessions`; `apps/shop/test/commerce-webhook.test.ts` (signature tolerance, rotation, tampered body, 5xx mapping).

### Licensing and security constraints
Documentation only. The webhook signing secret and service-role key stay in server environment variables; the ledger stores a payload hash, not the payload, because Checkout events carry customer email and address.

## Stripe idempotent requests

### Source and evidence
https://docs.stripe.com/api/idempotent_requests

### Observed architecture or workflow
The server stores the outcome of the first request for a key and replays it for retries; it compares parameters and rejects reuse of a key with different parameters; keys are pruned after 24 hours.

### Transferable principle
An idempotency record stores both the key and a fingerprint of the request, so a retry with different content is detected rather than silently treated as the original.

### Quincestone current implementation
Checkout already sends `Idempotency-Key: qs_checkout_<attempt>_<fingerprint>` to Stripe and keeps a unique `checkout_attempt_id` with a SHA-256 `checkout_fingerprint` (`20260911220653`). The webhook ledger keeps `payload_sha256` per event id.

### Gap
Before this branch the event ledger stored only the id; a different body under a known id could not be detected.

### Proposed correction
Hash the immutable event fields (id, type, created, livemode, api_version, data) and refuse to apply a failed event whose redelivery hash differs; open an `event_payload_mismatch` review instead.

### Implementation evidence
`20261207011000_payment_reconciliation_rpc.sql`, `v_hash` and the `event_payload_mismatch` branch.

### Acceptance tests
`stripe_webhook_atomicity.sql` E4.

### Licensing and security constraints
Documentation only. Hashing uses PostgreSQL's built-in `sha256`; no new extension.

## Stripe Checkout fulfillment

### Source and evidence
https://docs.stripe.com/checkout/fulfillment

### Observed architecture or workflow
Fulfillment must be driven by webhooks, not the landing page, because a customer may never reach it. The fulfillment function may be called multiple times, possibly concurrently, for the same session and must fulfil once. It checks `payment_status` and handles `checkout.session.async_payment_succeeded` for delayed methods.

### Transferable principle
Fulfil only from a verified provider event, once per payment, under a lock or uniqueness constraint, and treat delayed payment as a separate success event.

### Quincestone current implementation
`commerce_stripe_checkout_paid` locks the payment and order, checks `payment_status='paid'`, amount, currency and order reference, and inserts one fulfillment guarded by `commerce_fulfillments_order_uidx` (#142/#144). The `success_url` page does not mutate state, and the webhook rejects unsigned requests.

### Gap
main fulfilled from several non-atomic calls without money checks; #144/#158 rejected mismatched money by retrying forever rather than recording a review.

### Proposed correction
Money or reference disagreement is a terminal `commerce_payment_reviews` record that never marks paid; `checkout.session.expired` and `async_payment_failed` close the pending checkout (#153).

### Implementation evidence
`20261207011000_payment_reconciliation_rpc.sql` (`commerce_stripe_checkout_paid`, `commerce_stripe_checkout_closed`).

### Acceptance tests
`stripe_webhook_atomicity.sql` B, D, G, J; `concurrency/payment_same_event_eight_sessions`; handler test "never trusts a browser return from Checkout".

### Licensing and security constraints
Documentation only. No real Checkout Session was created.

## Stripe refunds

### Source and evidence
https://docs.stripe.com/refunds, https://docs.stripe.com/api/refunds/object, https://docs.stripe.com/api/events/types (`charge.refunded`, `charge.refund.updated`, `refund.created`, `refund.updated`, `refund.failed`).

### Observed architecture or workflow
Each refund is its own object with a stable id (`re_...`), amount, currency, PaymentIntent and status `pending`, `requires_action`, `succeeded`, `failed` or `canceled`. A refund can be pending for a long time and can fail after it was created, returning money to the balance. A charge can be refunded several times; the charge reports the cumulative `amount_refunded`.

### Transferable principle
Key refund records by the provider refund id, not by the event that announced them; treat the charge's cumulative amount as a watermark; account for pending refunds against the captured amount; handle failure after success explicitly.

### Quincestone current implementation
`commerce_stripe_apply_refund` upserts by `(provider, provider_refund_id)`, maps status forward-only, and accepts a new pending or succeeded refund only if pending plus succeeded refunds stay within the captured amount. `commerce_stripe_settle_refunds` sets `provider_amount_refunded = max(watermark, succeeded refunds)`.

### Gap
main and #144/#158 stored the event id as `provider_refund_id`; #153 used refund ids but fetched them from the Stripe API in separate non-atomic writes.

### Proposed correction
Use refund events and `charge.refunds.data` as the source of refund ids inside the transaction; no Stripe API call from the webhook. Over-capture, currency disagreement and success-then-failure become reviews. Legacy `evt_` rows are excluded from per-refund sums and carried by the watermark.

### Implementation evidence
`20261207011000_payment_reconciliation_rpc.sql` (`commerce_stripe_apply_refund`, `commerce_stripe_settle_refunds`, `commerce_stripe_charge_refunded`, `commerce_stripe_refund_event`); `20261207010000_payment_event_ledger.sql` (`commerce_refunds.provider_event_created_at`, review kinds).

### Acceptance tests
`stripe_webhook_atomicity.sql` C, D, F, G3, H'; `concurrency/payment_paid_refund_race`; `concurrency/payment_refund_capture_race`.

### Licensing and security constraints
Documentation only. Refunds are only recorded; the webhook never issues a refund.

## Stripe disputes

### Source and evidence
https://docs.stripe.com/api/disputes/object, https://docs.stripe.com/api/events/types (`charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`, `charge.dispute.funds_withdrawn`, `charge.dispute.funds_reinstated`). Retrieved 2026-12-07.

### Observed architecture or workflow
A dispute is its own object (documented example id `du_...`) with `amount`, `currency`, `charge`, nullable `payment_intent`, `reason`, `evidence_details.due_by` and `status`: `warning_needs_response`, `warning_under_review`, `warning_closed`, `needs_response`, `under_review`, `appeal_needs_response`, `appeal_under_review`, `won`, `lost`, `prevented`. The disputed amount can differ from the charge. Funds are withdrawn from and reinstated to the balance as separate balance transactions.

### Transferable principle
Key the record by the provider dispute id, keep the provider authoritative for evidence and outcome, and move status by phase because deliveries are unordered. Stop goods that have not left; never rewrite shipped state.

### Quincestone current implementation
None before this branch: dispute events fell through to `ignored`.

### Gap
A chargeback left no canonical record, no operator signal and no hold on unshipped fulfillment.

### Proposed correction
`commerce_disputes` plus `dispute_opened`, `dispute_lost`, `dispute_money_mismatch` and `dispute_outcome_changed` reviews, applied inside the existing ledger transaction.

### Implementation evidence
`supabase/migrations/20261207140000_payment_disputes.sql` (`private.commerce_stripe_dispute_event`, dispatcher).

### Acceptance tests
`supabase/tests/stripe_dispute_reconciliation.sql`; `supabase/tests/concurrency/payment_dispute_eight_events`.

### Licensing and security constraints
Documentation only. Evidence files and customer data from the dispute are not stored; operators work disputes in Stripe.

## Medusa payment module (open source)

### Source and evidence
https://docs.medusajs.com/resources/commerce-modules/payment/payment and https://github.com/medusajs/medusa/blob/develop/packages/modules/payment/src/services/payment-module.ts (`refundPayment_`), MIT licence (https://github.com/medusajs/medusa/blob/develop/LICENSE; Enterprise Edition material excluded).

### Observed architecture or workflow
A Payment has many Capture and many Refund records. `refundPayment_` runs in a transaction, locks the payment row (`FOR UPDATE`, with a lock timeout), re-reads captures and refunds under the lock, and rejects a refund when refunds (including pending ones) plus the new amount exceed the captured total ("You cannot refund more than what is captured on the payment."). The comment explains that without the lock two concurrent refunds both pass the guard.

### Transferable principle
Serialize all refunds of one payment on the payment row and evaluate the over-capture guard on committed totals read under that lock.

### Quincestone current implementation
`commerce_stripe_refund_target` locks the payment row before any refund read; the exposure sum and the insert happen under that lock in the same transaction.

### Gap
No refund-over-capture guard existed in main, #144, #153 or #158.

### Proposed correction
Adopt the lock-then-sum guard in SQL; when the provider reports a refund that would exceed the capture, record a review instead of rejecting the event (Stripe already moved the money, Quincestone must not hide it).

### Implementation evidence
`20261207011000_payment_reconciliation_rpc.sql` (`commerce_stripe_refund_target`, `v_exposure` in `commerce_stripe_apply_refund`).

### Acceptance tests
`concurrency/payment_refund_capture_race` (two 6000 refunds against 10000, eight sessions: exactly one applied, one `refund_exceeds_capture` review); `stripe_webhook_atomicity.sql` C4.

### Licensing and security constraints
MIT; the principle was re-implemented in PL/pgSQL, no Medusa code or naming was copied, and no Medusa dependency or infrastructure was added.
