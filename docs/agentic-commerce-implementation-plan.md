# Agentic commerce implementation slice

Status: PLANNED. Dependency: #186 (exact inspected head 5c3b9cd4e948c9fa3018a7a8a008c2921a4623e8); reconcile with financial strategy #185 before landing. This is an implementation checklist, not a new architecture authority.

## Catalogue
- Reuse Shop's canonical public catalogue reader and publication gates; never export drafts, supplier evidence, private media or costs.
- Map stable variant identifiers, approved integer minor-unit prices, currency, canonical URLs and verified availability to the provider's documented feed schema. Omit unknown required fields rather than fabricate them.
- Default distribution off; require verified merchant eligibility and explicit channel approval. Support withdrawal and stale feed detection.

## Checkout
- Reuse existing server-authoritative checkout and order reconciliation. Revalidate publication, price, currency, inventory, shipping and tax before payment. Bind customer authorization and idempotency to the checkout session; never accept client-supplied totals or payment success.
- Verify provider signatures and reconcile committed terminal ledger state before acknowledging events. No fulfillment on redirects or unverified payment.
- Keep machine payments and agent wallets separate and deferred pending policy and eligibility.

## Acceptance
- Tests: draft/private exclusion, inactive variants, unpublish, price changes, unavailable inventory, duplicate requests, invalid signatures, replay, currency mismatch, and provider failure.
- Run pnpm check and independent exact-head CI; verify against canonical non-production Supabase and Stripe test mode before activation.
- BLOCKED: canonical Stripe account eligibility, jurisdiction, sandbox credentials, signed-in order ownership and approved non-production environment. No production changes authorized.

Provider references to validate before implementation: https://docs.stripe.com/agentic-commerce and https://docs.stripe.com/payments/machine.

## Discovery readiness pilot (PR #187 reconciliation)
- The bounded Edge intake and local feed-format preflight are a separate, earlier stage; see [implementation and evidence](discovery-readiness-pilot.md). Merchant evidence is unverified and a review request cannot authorize distribution, checkout, payment or a paid engagement.
- The database reconciliation is a release candidate only. Do not activate until exact-head CI, database replay, non-production runtime, ingress abuse control and independent acceptance are recorded. Preserve #185 and #186 gates.
