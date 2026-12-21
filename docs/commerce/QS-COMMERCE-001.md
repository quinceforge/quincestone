# QS-COMMERCE-001 — supplier-connected commerce

## Scope and authority

Baseline: existing draft PR #205, exact `e1e5d7308622034b2516d872e65ac88f34fa555b`. This is a separate, stacked Dev-only sourcing candidate, not part of the production recovery migration. Supabase remains canonical for products, variants, quality evidence, payments, orders and fulfillment. No second storefront or provider-owned catalogue authority. No production credentials, supplier purchases, shipping, or database writes from this implementation session.

### P0 — implemented source, not connected

- Admin Commerce links to an operator-only supplier sourcing workbench. Every server entry point checks platform role before network or database access.
- Explicitly enabled only with Vercel preview environment and the exact existing Dev Supabase project. The provider credential must be entered privately as Preview-only `CJ_API_KEY` (sensitive server environment variable; no browser prefix); `QS_CJ_DISCOVERY_ENABLED=true` enables the pilot only after acceptance. Keep both absent from Production.
- Fixed official CJ API origin and bounded searches; token cached in the process, serialized calls, no redirects, timeout, no automatic retry of external writes. In-process serialization does not enforce distributed account quotas; account points and quota costs require review before increasing usage.
- Inspect catalogue and exact variant identity; show reported China CJ warehouse inventory (not factory stock, not reservation). Estimate destination-specific one-unit shipping from China using provider logistics and listed extras. Unknown/malformed money fails closed. No country or stock guarantee.
- Calculator uses USD integer minor units, explicitly entered fixed/percentage cost assumptions and a contribution margin floor with conservative rounding. Estimated contribution is not realized profit; no automatic FX, tax, duty or payment fee assertion.
- Explicit operator confirmation creates one PRIVATE draft through existing transactional `commerce_create_product_draft` command with re-fetched supplier variant/freight, deterministic slug and exact internal `CJ-<vid>` draft SKU. Duplicate identity fails closed; no pre-approved supplier, QA, cost or media rights. Product copy is operator authored. There is no supplier cost/quote history persistence yet; draft price is a proposal, not a verified margin. Existing five department and supplier evidence policies remain authoritative.
- Pure test helper can build a deterministic sandbox order body with synthetic address, fixed `isSandbox=1` and `payType=3` (create without paying). No order POST transport exists in this P0 client; not exposed as an action or scheduler. P2 must independently query the returned order and confirm sandbox identity before accepting it. No ability to place live orders or debit CJ balance. No CJ credentials available; actual provider sandbox behavior BLOCKED on account connection and exact Dev acceptance.

### Subsequent independently gated slices

1. **P1 governed sourcing persistence:** immutable quote/variant mapping evidence to canonical existing supplier/product tables, freshness and provenance, reviewed shipping, product media rights and sample quality. Reprice only private drafts until authorized policy; preserve approved prices and pause sales on stale/unavailable inventory. No fabricated data. Start with a handful of low-risk Drive, Home, Pet, Travel, Work items and one explicitly approved market.
2. **P2 paid-order fulfillment sandbox:** durable idempotent outbox keyed to canonical fulfillment/order identity; gate verified succeeded payment, correct amount/currency, order nonterminal, no refund/hold, approved exact SKU, fresh cost and complete address. Lock and claim once, record remote order reference, query by idempotent reference after ambiguous response. Sandbox only, synthetic address. Never acknowledge shipment on an unconfirmed response. Reconcile unknown outcomes before retries.
3. **P3 tracking and exceptions:** verified provider identity, durable event receipts and polling, monotonic states, cancellation/refund hold, stock changes, audit, customer notifications via existing Resend. Avoid customer PII in logs and never share provider credentials/labels. Verify provider webhook auth protocol before activation; do not trust arbitrary payloads.
4. **P4 realized contribution ledger:** attached to canonical paid order/items/refunds; integer currency-specific actual supplier invoice, shipping, actual payment fees, tax/duties, FX, refunds, ad allocation; separate estimated, booked and realized contribution and settlement liquidity. No claim of profit from pending balances or unverified quote.
5. **P5 monitored limited release:** independent review, isolated CJ sandbox and Stripe test-mode payment-to-fulfillment replay, actual shipping market and merchant/payment eligibility, sample returns, chargeback and cash reserve policy; explicit owner spend cap and documented approval required before real CJ balance payments. Release only following production recovery acceptance.

### Verification

Local native Node fixture tests: 7 suites, 7 pass (environment denial, exact cent parsing, 384 margin matrix cases, nested catalogue/duplicates, stock origin/freight/tokens, mismatch/provider failure, deterministic unpaid sandbox body). Automatic test file for hosted Vitest. Full repository `pnpm check` needs installed monorepo dependencies; CI on exact candidate is required. No production or Dev hosted database changes, no actual CJ request.

Official contracts inspected 2026-12-21:
- https://developers.cjdropshipping.com/en/api/api2/api/auth.html
- https://developers.cjdropshipping.com/en/api/api2/api/product.html
- https://developers.cjdropshipping.com/en/api/api2/api/logistic.html
- https://developers.cjdropshipping.com/en/api/api2/api/shopping.html
- https://developers.cjdropshipping.com/en/api/start/development.html
