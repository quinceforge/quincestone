# QS-OSS-004 — Admin/Shop source recovery and adoption gate

Status: RECONCILIATION IN PROGRESS; NOT ACCEPTED. Non-production audit branch only.
Canonical base: `main` at `79f2c0a783c28a9bec969f6acd95b2dc84d67b74`.
No production deploy, migration, merge, Stripe operation, or external purchase is authorized by this file.

## Source candidates (do not merge wholesale)
- PR #177: `owenshenry/payment-reconciliation`, observed `1e1ba2923168ec95666bfc5adc7a891e5db00e74`; diverged from main (40 ahead, 119 behind).
- PR #186: `codex/admin-shop-publishing`, observed `b3dddd0dd72355daa0eb9184030c1a053eac4d0e`; diverged from main (6 ahead, 75 behind).
- #186 already includes transactional payment migrations and Admin product-management features. Preserve subsequent main-line security and QVS changes.
- Neither PR had an approving GitHub review at inspection.

## Verified risk on main
`apps/shop/api/commerce-webhook.ts` independently updates payment, order, and fulfillment records without checking every database error or ensuring one atomic transaction. It can acknowledge partial reconciliation. Do not enable real checkout against an unverified payment path.

## Recovery order
1. Pin all source SHAs; enumerate overlapping changes and migration ancestry; check for duplicate migration identifiers and conflicts with current main.
2. Recover the transactional Stripe event-ledger/RPC contract from #177/#186, not the old non-atomic webhook. Preserve provider signature checks, amount/currency/session/order validation, idempotency, retryable failure, stable refund identities, and dispute review.
3. Recover Admin product draft/edit/preview/publish flows from #186 with server-authoritative platform roles, canonical Supabase RPCs, and immutable audit. Do not grant customer-workspace roles platform authority.
4. Verify inventory, fulfillment, return, and supplier gating before any public product activation.
5. Keep QVS black/titanium/platinum institutional identity, existing shared UI, canonical Supabase and Stripe authority unchanged.
6. Evaluate Refine for list/form presentation only; evaluate Medusa's commerce workflows in an isolated mocked environment only. No second live order/payment ledger.

## Required acceptance evidence
- Exact SHA and diff review against main and both candidate PRs.
- Full pnpm lint/typecheck/test/build and database migration replay.
- PostgreSQL race tests: duplicate/out-of-order Stripe events, concurrent capture/refund, partial failures, replay and retry.
- Negative tests for unauthenticated product mutation, wrong platform role, cross-tenant data, supplier unapproved products and unverified prices.
- Browser checks for Admin draft/edit/preview/publish and Shop discovery/cart/checkout with synthetic Stripe fixtures only.
- Independent reviewer verdict on the exact final commit and human authorization before any merge or deployment.

## Current decision
HOLD. This branch records reconciliation requirements, not recovered executable code or passing new tests.
