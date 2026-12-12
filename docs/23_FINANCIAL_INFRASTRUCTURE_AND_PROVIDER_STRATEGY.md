# Quincestone — Financial Infrastructure and Provider Strategy

**Status:** owner-approved strategy (2026-12-07). Architecture and contracts in this document are **PLANNED** unless a row cites implementation evidence. Approval of the strategy does not authorize production deployment, live financial products, real payments, production migrations, regulatory representations or merging open pull requests.

This document owns Quincestone's financial infrastructure strategy, provider responsibility boundaries, revenue architecture, the Stripe product adoption matrix, marketplace, agentic and machine commerce gates, and the build-versus-buy gate. Current provider and eligibility **evidence** lives in the [provider register](11_PROVIDER_REGISTER.md). Ecosystem architecture stays in the [canonical architecture](00_COMPANY_ARCHITECTURE.md); the shared-backend boundary stays in [One Quincestone Backend](03_ONE_QUINCESTONE_BACKEND.md).

## Strategy

Quincestone owns commercial relationships, demand intelligence, business operations, customer experience, governance and commercial orchestration. It uses Stripe, and other approved providers where Stripe is not eligible, for financial execution and commodity infrastructure.

Quincestone does **not** build banking, payment processing, card issuing, merchant settlement, stored-value wallets, financial compliance infrastructure, subscription renewal, invoice collection, billing-cycle calculation or payment retry infrastructure when an eligible provider capability exists.

Using a provider does not remove Quincestone's own licensing, tax, consumer-protection, data-protection or contractual obligations. Those are determined by Quincestone's actual legal entity, jurisdictions and commercial role, which are not yet verified (see the [eligibility register](11_PROVIDER_REGISTER.md#financial-provider-eligibility-register)).

## Responsibility boundary

| Concern | Authority | Rule |
|---|---|---|
| Customer, workspace, merchant relationship, catalogue, price, agreement, order, fulfillment, entitlement | Quincestone (one `quincestone` Supabase project) | Canonical commercial record. One record per real-world entity. |
| Payment, refund, dispute, payout, balance, invoice payment, subscription billing state for provider-executed transactions | The executing provider (Stripe preferred) | Quincestone reconciles provider events into its records; it never asserts a provider outcome the provider has not confirmed. |
| Payment confirmation | Verified provider event, applied server-side | Never a browser redirect, client callback or agent claim. |
| Card data, bank credentials, identity documents | Provider-hosted surfaces | Never stored or proxied by Quincestone. |
| Consequential financial action (refund, payout, fee change, agent purchase) | Explicit Quincestone policy, authorized human or delegated authority with limits | Idempotent, audited, Human Review where policy requires. |

## Financial integration layer

One provider-compatible layer, inside the existing server boundaries and the one backend. No separate payment service or database.

- **Stable identifiers:** every provider object is stored as `(provider, provider_object_id)` (for example `('stripe', 're_...')`). Event ids are never reused as object ids.
- **Durable event processing:** one ledger row per provider event; signature verified on the raw body; one database transaction applies the event; terminal outcomes answer duplicates; failures roll back and retry; an attempt budget parks unprocessable events for human review. Implemented for Stripe Checkout, refunds and disputes in [#177](https://github.com/quinceforge/quincestone/pull/177) and [#184](https://github.com/quinceforge/quincestone/pull/184) (**IMPLEMENTED in source, not merged, not DEPLOYED**).
- **Normalized financial events:** each provider adapter maps provider events onto Quincestone's state transitions (payment captured, payment failed, checkout closed, refund recorded, dispute recorded) and review kinds. The SQL reconciliation functions are the normalizing boundary today; a second provider adds its own adapter and ledger provider value, not a parallel order model.
- **Capability detection:** before a flow is offered, the server checks the provider capability register for the merchant's legal entity country, currency, payment method and product. Unsupported combinations fail closed with an honest message. **PLANNED**; no second provider is eligible-verified yet, so no runtime abstraction is built ahead of it.
- **Reconciliation exceptions:** money, currency, reference, over-refund, refund after shipment, dispute and unmatched-event disagreements become `commerce_payment_reviews` records. An Admin queue and governed resolve command are **PLANNED**.
- **Fees and reporting:** provider fees, balance transactions and payouts are read from provider reporting (Stripe reports, Sigma where eligible). Quincestone does not recompute provider fees. Import into canonical records is **PLANNED** behind the build-versus-buy gate.

## Revenue architecture

Terms are distinct in data models, reports and copy:

| Term | Meaning |
|---|---|
| Gross merchandise volume (GMV) | Total buyer-paid value of all transactions on Quincestone surfaces, including third-party merchant sales |
| Gross sales | Quincestone-owned retail sales (Quincestone is the seller) |
| Platform revenue | Fees and subscriptions Quincestone earns (platform fees, Business OS and merchant subscriptions, usage, enterprise agreements) |
| Taxes | Amounts collected on behalf of tax authorities; never revenue |
| Provider fees | Processing, dispute and payout fees charged by the provider |
| Refunds | Returned buyer funds, tracked per refund id |
| Merchant proceeds | Amounts owed to third-party merchants after platform fees |

Subscriptions, invoices, usage-based charges and payment retries use Stripe Billing and Invoicing where eligible. Quincestone owns **entitlements**: a workspace capability is granted only from verified billing state reconciled from provider events, and revoked on verified cancellation or non-payment. Billing state from the browser is never an entitlement. **PLANNED** (Phase 5).

## Marketplace (Stripe Connect)

Quincestone-owned retail (Quincestone is seller of record) and third-party marketplace sales are separate transaction types with separate records and reporting. **PLANNED** (Phase 6), gated on eligibility.

- Evaluate charge types against the actual seller of record, refund and dispute liability and negative-balance responsibility: direct charges (connected account is the merchant), destination charges and separate charges and transfers (platform is the merchant on the charge). See [Connect charge types](https://docs.stripe.com/connect/charges).
- Prefer Stripe-hosted or embedded onboarding and financial views over rebuilt interfaces.
- Record merchant eligibility, connected account relationship, onboarding status, capabilities, authorized platform fee, payout status, refunds, disputes and reconciliation in Quincestone; Stripe stays authoritative for account capability and fund movement.
- Quincestone does not hold merchant funds independently and does not build a stored-value wallet.
- Connect country support depends on the platform's country, and self-serve cross-border payouts are limited to listed regions ([Connect cross-border payouts](https://docs.stripe.com/connect/connect-cross-border-payouts)). Nigeria is not a listed region. A Nigeria-based marketplace needs a separately evaluated route (for example Paystack split payments) before any design.

## Agentic and machine commerce

Core and Edge may recommend, discover, prepare and orchestrate. They never complete a consequential financial action without explicit customer or workspace authority, policy checks, spending limits, idempotency and audit evidence, and they never bypass customer authorization.

- **Agent-ready catalogue (Phase 9):** machine-readable product, current price and availability, checkout contract, order status, fulfillment commitment, return policy and merchant identity, all derived from the same published catalogue and server-side price as Shop. Unpublished products never leave the catalogue boundary.
- **Stripe Agentic Commerce Suite / Agentic Commerce Protocol / Shared Payment Tokens:** documented as preview or limited-country capabilities (US, Canada and listed European countries for Stripe-managed agent checkout). **BLOCKED** on Quincestone entity eligibility.
- **Machine payments (MPP, x402):** for future paid Quincestone services (supplier discovery, procurement intelligence, verified catalogue access, governed automation). Gated until eligibility, security, unit economics and demand are established. Use provider infrastructure; never invent a payment network. **DEFERRED**.

## Embedded financial services

Treasury, Issuing, financing, credit and card programmes are separately governed future capabilities. Documented availability is limited (for example commercial Issuing in the US, Canada, UK and supported EEA countries; Treasury financial accounts in the US). Quincestone does not represent itself as a bank, lender, card issuer, licensed payment processor or regulated financial institution, and activates none of these without separate approval and verified authority. **DEFERRED** (Phase 10).

## Deals and procurement

Quincestone keeps authority over RFQs, quotations, negotiation, counteroffers, approvals, version-specific agreements, purchase orders, fulfillment and outcomes. An approved agreement version may produce a provider invoice or Payment Link; the provider executes collection; the paid state returns as a verified event against that agreement version. Ordinary payment collection is not escrow and is never described as escrow. **PLANNED** (Phase 8).

## Stripe product adoption matrix

Retrieved 2026-12-07 from public Stripe documentation. "Documented" means what Stripe publishes; it is not evidence that Quincestone is eligible. Quincestone eligibility for every row is **BLOCKED** until the legal entity and the canonical Stripe account are verified.

| Capability | Quincestone use | Decision | Phase | Documented availability / source |
|---|---|---|---|---|
| Checkout (hosted) | Shop and Corporate payment collection | **Adopt** (in use in source) | 3 | [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment) |
| Webhooks + idempotent requests | Durable event ledger, retry-safe calls | **Adopt** (IMPLEMENTED in #177) | 3 | [Webhooks](https://docs.stripe.com/webhooks), [Idempotent requests](https://docs.stripe.com/api/idempotent_requests) |
| Refunds | Recorded from provider events; issuing refunds goes through a governed command | **Adopt** | 3 | [Refunds](https://docs.stripe.com/refunds) |
| Disputes | Recorded, holds unshipped goods; evidence submitted in Stripe | **Adopt** (IMPLEMENTED in #184) | 3 | [Dispute object](https://docs.stripe.com/api/disputes/object) |
| Radar | Fraud screening on Quincestone charges | **Adopt** when account verified | 3 | [Connect integration recommendations](https://docs.stripe.com/connect/integration-recommendations) notes Radar scope by charge type |
| Billing, usage-based billing, Customer Portal | Business OS, merchant and API subscriptions; entitlements stay in Quincestone | **Adopt** | 5 | Stripe Billing docs |
| Invoicing, Payment Links | Deals agreements, enterprise invoices | **Adopt** | 5, 8 | Stripe Invoicing docs |
| Tax | Tax calculation where Quincestone has obligations | **Evaluate** after tax responsibilities are mapped | 5 | [Stripe Tax](https://docs.stripe.com/tax) |
| Managed Payments (Stripe as merchant of record) | Digital products only (SaaS, software, digital content) | **Evaluate** for Business OS subscriptions; not for physical Shop goods | 5 | [Managed Payments](https://docs.stripe.com/payments/managed-payments) |
| Connect + embedded components | Third-party merchants, onboarding, merchant finance views | **Evaluate** | 6 | [How Connect works](https://docs.stripe.com/connect/how-connect-works) |
| Organizations | Multiple Stripe accounts (for example a future second entity) under one view | **Evaluate** when a second account exists | 10 | [Organizations](https://docs.stripe.com/get-started/account/orgs) |
| Identity | Merchant or high-risk verification | **Evaluate**; documented as available to US users | 6 | [Identity](https://docs.stripe.com/identity) |
| Sigma, financial reports, Revenue Recognition | Finance reporting and close | **Evaluate** | 5 | Stripe reporting docs |
| Agentic Commerce Suite, ACP, Shared Payment Tokens | Agent-distributed catalogue and checkout | **Evaluate**, gated | 9 | [Sell through agents](https://docs.stripe.com/agentic-commerce/for-sellers), [ACP](https://docs.stripe.com/agentic-commerce/acp) |
| Machine Payments Protocol | Paid machine-accessible services | **Defer** | 9 | [MPP](https://docs.stripe.com/payments/machine/mpp) |
| Stripe Apps, Workbench | Operator tooling inside Stripe Dashboard | **Evaluate** for operators; no customer data leaves Quincestone policy | 7 | Stripe Apps docs |
| Terminal | In-person sales | **Defer**; no in-person channel | 10 | Stripe Terminal docs |
| Treasury, Issuing | Embedded finance | **Defer**; separate approval and authority | 10 | [Treasury](https://docs.stripe.com/treasury), [Issuing](https://docs.stripe.com/issuing) |

### Capability status (2026-12-07)

Status uses the canonical definitions. Research, the adoption decision and owner approval of this strategy are not activation.

| Capability | Status | Evidence |
|---|---|---|
| Payments / Checkout (hosted), Corporate Edge Assessment | **IMPLEMENTED** in source (`apps/web/api/create-checkout.ts`, live price id hardcoded). Live product and price existed on 2026-09-15; current **DEPLOYED** and **CONNECTED** state unverified | No webhook and no canonical order or payment record: the paid state exists only in Stripe. `payment-status.ts` reads the session server-side; #156 restricts its response to minimal state |
| Payments / Checkout (hosted), Shop | **IMPLEMENTED** in source (`apps/shop/api/commerce-checkout.ts`, server-side price) | Production catalogue empty, so no sellable checkout exists |
| Webhook event ledger, atomic reconciliation, refunds | **IMPLEMENTED** in #177 (unmerged); `database` CI passed on `1e1ba29` after an infrastructure re-run | No webhook endpoint verified on any account |
| Disputes | **IMPLEMENTED** in #184 (unmerged, stacked on #177) | Webhook subscription **BLOCKED** |
| Payment Element | **PLANNED**; hosted Checkout preferred until a custom flow is justified by the build-versus-buy gate | — |
| Connect, hosted/embedded onboarding, embedded components | **PLANNED** (Phase 6); eligibility **BLOCKED** | — |
| Billing, Usage Meters, Customer Portal, Invoicing, Payment Links | **PLANNED** (Phases 5 and 8) | — |
| Radar, Tax, Identity, Reports, Sigma, Revenue Recognition | **PLANNED**; eligibility **BLOCKED** | — |
| Agentic Commerce Suite, machine-payment protocols | **DEFERRED** (Phase 9); eligibility **BLOCKED** | — |
| Managed Payments | **PLANNED** evaluation for digital subscriptions only | — |
| Stripe Apps, Workbench | **PLANNED** for operator diagnostics; Admin links to Workbench instead of duplicating provider event inspection | — |
| Terminal, Treasury, Issuing | **DEFERRED** (Phase 10); separate approval required | — |
| Paystack | **PLANNED** evaluation; no account, credential or integration | — |

Reference engineering for adopted capabilities follows the existing format in `docs/reference-engineering/` (introduced by #177, #181 and #183): documented source, observed behaviour, transferable principle, current implementation, gap, correction, evidence, tests, licensing. It distinguishes documented capability, observed behaviour, engineering inference and unavailable private implementation. No proprietary Stripe asset, branding or undocumented system is copied or assumed.

## Build-versus-buy gate

Before introducing a new subsystem, the PR or architecture decision record answers:

1. Business requirement.
2. Existing provider capabilities.
3. Eligibility for Quincestone's verified entity and jurisdictions.
4. Integration cost.
5. Independent build cost.
6. Regulatory implications.
7. Security implications.
8. Operating and maintenance cost.
9. Provider dependency and portability.
10. Recommended decision.

Prefer established infrastructure where it meets the requirement without compromising Quincestone's commercial authority. A build decision that recreates a capability listed in [Strategy](#strategy) needs an approved architecture decision record.

## Security and acceptance gates

In addition to the [security](08_SECURITY.md) and [release](12_RELEASE_PROCESS.md) gates, a financial slice is complete only with:

- secret and restricted provider keys in server environments only, per environment, never in the browser or repository;
- signature verification on raw bodies, an event ledger, idempotency keys with request fingerprints, and replay, out-of-order, concurrent-delivery and partial-failure tests against the replayed migration history (the `database` workflow from #173);
- sandbox evidence on the **canonical Quincestone** provider account (never another company's account) for every event type the slice handles;
- money and currency checks against canonical records, and review records instead of silent correction;
- authorization tests proving browser roles, IDs, prices and redirects are never trusted;
- exact preview and production SHAs, and separate approval for live activation.

## Execution order

| Phase | Scope | Current work |
|---|---|---|
| 1 | Repository reconciliation, canonical documentation | [execution register](audit/2026-12-05-ecosystem-execution-register.md), #174, this document |
| 2 | Provider eligibility, financial architecture, regulatory responsibility map | [eligibility register](11_PROVIDER_REGISTER.md#financial-provider-eligibility-register); owner inputs BLOCKED |
| 3 | Database CI, payment integrity, security remediation | #173, #177, #184, #156, #159, #160, #161, #176, #178, #179 |
| 4 | Shared identity, explicit workspace context, organizational authorization | #181 (reconciles #140, #154, #162) |
| 5 | Billing, invoicing, entitlements | not started |
| 6 | Connect and governed merchant commerce | not started; eligibility first |
| 7 | QVS 4 and six-surface integration | #171, #172, #183 (pending brand approval and trademark clearance) |
| 8 | Inventory, fulfillment, procurement, commercial operations | #180, #175, #163 to #170, #145, #155 |
| 9 | Agentic and machine commerce | not started; gated |
| 10 | Advanced financial capabilities, international expansion | deferred |
| 11 | Independent production acceptance | Artemis plane PLANNED |

Independent, unblocked phases run in parallel where they do not share migrations or files. The register records dispositions and exact evidence.
