# QS-COMMERCE-002 — Unified Commercial Infrastructure (UCI)
 
Owner approved the product direction on 2026-12-29. This is a distinct sub-workstream (QS-COMMERCE-002-UCI) of the existing commerce programme; preserve the supplier-adoption work in the recovery candidate. No production authorization. Source baseline: main 79f2c0a783c28a9bec969f6acd95b2dc84d67b74. Integrated recovery #219 is a separate dependency, not modified or superseded by this work.

## Architecture and sequence

All capabilities belong to existing product boundaries, one canonical Supabase/Auth/migration ledger, approved QVS neutral institutional identity, and the controlled commercial Forest palette. No new application, identity provider, independent store of canonical records, or proprietary benchmark assets. Business membership does not grant merchant, Admin, payment or publication authority.

| Unit | Capability and owning surface | Existing dependency / reuse | Completion gate |
| --- | --- | --- | --- |
| UCI-01a | Business / Studio private storefront profile preview | Business context and workspace membership on main; #203 App evolution | Authorized persisted profile projection, deny cross-workspace, no public or checkout |
| UCI-01b | Merchant entitlement, storefront drafts, templates, domain ownership and publication | #219 recovery, #203, canonical identity | Server-bound merchant approval; draft/version/rollback; domain verification, privacy and safe public reads |
| UCI-02 | Canonical Catalog, Shop, Checkout, Payments | #219, #221, #186, #187 | Published offers, price/inventory verification, test-provider settlement and idempotency; local PSP eligibility |
| UCI-03 | Supply, Deals, wholesale, procurement | #207, #179, #180, supplier adoption | Verified suppliers, RFQs, accepted versioned terms, MOQ and landed cost, governed fulfillment |
| UCI-04 | Register, Orders, Inventory, Mobile | #180, #219 | Staff scope, branch stock, offline queue conflict/replay, reconciliation, receipts |
| UCI-05 | Logistics, delivery, returns, support | #180, #219 | Test carrier quotes, tracking, exception and refund reconciliation |
| UCI-06 | Engage, Promotions, Growth, Channels | #211 intent governance, permission/consent contracts | Opt-in, unsubscribe, delivery and attribution; advertising not authorized |
| UCI-07 | Insight, analytics, Edge, Experiments | #216, #176, #219, #203 | Persisted evidence, review and role-bound actions, real metrics, safe dry runs and versioned rollback |
| UCI-08 | Markets, Global Commerce, tax, Finance Partners | #185, verified provider eligibility and jurisdictional review | Currency and landed costs, shipping, disclosures, licensed partners only; no custody or lending |
| UCI-09 | API, developer SDK, Extensions, Partners, agentic discovery | #187, Core policy, API boundary | Scoped tokens, versioning, rate limits, signed webhooks, consent and independent tenant testing |

UCI-01a deliberately uses the existing business context rather than inventing another merchant table. A private preview is not a public storefront or proof of commerce activation. Profile description and offerings are merchant-entered drafts, not certified product claims. No public URL, domain binding, product publishing, prices, order creation or payment action is exposed. Owners/admins edit through existing profile flow; members can read only according to existing membership and RLS. An unavailable database is an error, not an empty business. No new migration or host setting is needed for this slice.

## Release prerequisites

- #219 exact protected recovery and hosted compatibility clearance, independently accepted and separately authorized for migration/release as applicable.
- Reconcile this small App delta with #203 / #205 and #219 before any integrated release. #221 and #220 own their Shop and Corporate reconstruction; do not merge them wholesale into this branch.
- Keep #216 paid Insight, #207 supplier sourcing and #187 agentic work separate until qualified; do not represent external connectors as active.
- For each subsequent unit: exact final SHA Quality, Artemis and relevant DB/security/browser tests; protected isolated runtime evidence; separate independent human acceptance; explicit owner production authorization. No hosted migrations, real transactions, live supplier calls, production deploy or merge authorized by direction approval.
- Nigeria-first market validation: NGN and bank transfer with eligible licensed providers, mobile/lightweight UX, WhatsApp integration subject to approval, explicit local delivery terms. Pilot with Candy Elite Imports only after commercial consent, tenant isolation and sandbox contract proof.

## UCI-01b.1 — private versioned Studio (stacked candidate)

This increment is a private design foundation, **not** merchant certification. Two original QVS neutral templates, editable headline/introduction and a read-only canonical offering projection; an owner/admin may append and restore a recent design as a new revision. Member read access follows existing workspace membership. Authenticated users cannot update/delete revisions or spoof authors; stale concurrent writes conflict. No public data projection, domain provisioning, merchant entitlement, product purchase or publication function exists.

The pending SQL is deliberately outside the tracked migration ledger because recovery #219 and release #10 remain gated. The dedicated CI workflow applies it to disposable loopback Supabase only after exact tracked migration replay. The existing application preview remains available; Studio is disabled unless the server-only flag `QS_STOREFRONT_DRAFTS_ENABLED=true` is explicitly configured in a qualified isolated environment. Do not set this flag or apply the pending SQL on hosted infrastructure without authorization. No migration identity assigned while recovery is frozen; use the approved CLI to create the final migration on reconciliation.

Remaining UCI-01b scope: merchant participation and operator review, consent for public fields, verified domain ownership, public publication and withdrawal with safe read projections, protected authenticated browser and concurrency acceptance. These require separate exact recovery, provider/tenant policy and independent acceptance evidence. No claim of hosted persistence or merchant activation.
The pending SQL regression also lives outside the ordinary tracked test glob, so replay of the frozen recovery migration sequence never expects a table that is not yet included.
