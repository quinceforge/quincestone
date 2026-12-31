# QS-APP-009 — sandbox commercial payments

Scope: source-only Dev sandbox. Depends on PR #244 (agreement review). No legal execution, production billing, live charge, migration or deployment authorization. The test invoice is not a tax invoice or receivable.

## End-to-end source workflow

1. Owning actor issues a sandbox invoice from a saved USD draft only after both currently authorized sides acknowledged the exact immutable agreement. Unresolved decisions or cancellation/dispute requests block issuance. The acknowledging counterparty is the designated payer.
2. App uses the existing scoped deal authority and calls `POST /v1/qde/sandbox/checkout` with the user's access token. The API invokes the user-scoped RPC, then creates/retrieves one Stripe sandbox Checkout Session using the persisted amount and stable idempotency key. It returns the provider URL only after service-only binding succeeds.
3. `POST /v1/qde/sandbox/webhook` verifies signature against exact raw bytes and timestamp, rejects live events, and calls the service-only reconciliation RPC. The existing `commerce_stripe_events` ledger gains a target discriminator. The exact invoice, session, currency, amount, client reference and intent must match. Unpaid completion does not confirm payment. A replay does not create another receipt. Mismatches are parked in the ledger as review. Late failure cannot reverse confirmed test payment.
4. App displays a provider-confirmed **sandbox** receipt; never counts it as collected revenue or advances the deal to executed. Failed/expired attempts require operator review rather than unsafe re-creation.

## Explicit Dev-only activation (not performed)

- Verify migration replay and independent acceptance; obtain explicit owner authorization before Dev migration.
- Source hard-codes verified Dev project ref `izzmxfbgzoiftigzuryg`; production project `djsfgsqsuqcgcriwfaxu` is rejected. This is deliberate isolation during qualification, not a production deployment contract.
- Authorized Dev DB operator admits the sandbox by inserting the singleton enabled row in `private.qde_sandbox_admission` only after the migration and gate review. No migration seeds it.
- Configure the API on an isolated Dev environment with `QS_QDE_SANDBOX_ENABLED=true`, `QS_QDE_SANDBOX_SUPABASE_URL`, `QS_QDE_SANDBOX_PUBLISHABLE_KEY`, `QS_QDE_SANDBOX_SERVICE_ROLE_KEY`, `QS_QDE_SANDBOX_STRIPE_KEY` (restricted sandbox key), `QS_QDE_SANDBOX_WEBHOOK_SECRET`, and `QS_QDE_SANDBOX_RETURN_URL` (fixed private Dev App URL). Store secrets as sensitive server-only variables. Never reuse Shop keys or its webhook destination.
- In a separate Stripe sandbox subscribe the Dev API webhook to checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, checkout.session.expired. Do not forward this sandbox to Shop. Both provider destination and raw-event verification must be proven.
- App flags `QUINCESTONE_QDE_APP_ENABLED`, `QUINCESTONE_QDE_COMMERCIAL_REVIEW_ENABLED`, `QUINCESTONE_QDE_SANDBOX_PAYMENTS_ENABLED` must be true in the Dev App. `QUINCESTONE_QDE_SANDBOX_API_URL` is the fixed Dev API checkout endpoint; not a user-controlled URL. Neither production App nor production API custom domain is accepted.
- Reconcile the exact receipt and ledger after a sandbox payment, async payment and failure. Test duplicate and mismatched events, unauthorized users, disabled admission, and checkout retry. On rollback disable flags and admission; preserve all test evidence. Do not disable admission while expecting pending sandbox reconciliations without an operator plan.

## Before any production payment

Legal party and verified signature authority, merchant-of-record/marketplace payout and settlement rules, tax and invoice numbering must be separately approved and verified. Implement governed real invoice issuance (separate live records), refund/dispute/reversal handling, net collected revenue, payment retries/cancellation, monitoring and operator review. Do not convert test records into live records. No refund processing or dispute settlement is implemented here. No real Stripe call has been made during source verification.
