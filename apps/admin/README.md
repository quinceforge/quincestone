# Quincestone Admin

`apps/admin` is the internal control plane through which Quincestone operates Quincestone: platform health, assessment review, product/commerce/deal governance, Human Review, evidence, publication, provider and security controls, analytics and support operations.

No customer access is implied. Platform-operator authority must be independently established server-side and must never be inferred from individual authentication or ordinary workspace membership.

Admin uses audited server-side commands against the shared `quincestone` Supabase backend. It owns internal control, not a separate operator database; platform authority remains independently verified and product mutations remain governed and traceable.

Development: `pnpm --filter @quincestone/admin dev`. Quality gate: `pnpm --filter @quincestone/admin check`.

The current shell is fail-closed where verified operator authority is unavailable. See [Admin control plane](../../docs/18_ADMIN_CONTROL_PLANE.md), [One Quincestone Backend](../../docs/03_ONE_QUINCESTONE_BACKEND.md), and the [canonical architecture](../../docs/00_COMPANY_ARCHITECTURE.md).

### Private product creation

The candidate `/commerce/products/new` workflow accepts an authenticated platform operator, validates product identity/content and optional variant SKU/currency/integer minor-unit price, then calls `commerce_create_product_draft`. One database transaction creates a research/private/draft product, blocked QA, initial content, optional inactive variant and actor-bound audit event. Duplicate slug/SKU fails atomically; on an uncertain response, check the product list rather than repeatedly creating drafts. The UI never writes an approval, supplier evidence, inventory or publication state.

Home/Pet display canonical names but retain the existing home-outdoor/companion database values until the department migration; Work is intentionally unavailable. The existing platform role RPC wrapper (#159) and the correct project migration ledger must be reconciled before runtime verification. No production product creation or publication is authorized by this work. The existing publication gate must separately recover supplier mapping enforcement (dropped by later tracked gate definitions); full content editing, variant updates, supplier/QA approvals and publication remain separate tasks.

### Publication authority

The additive commerce publication authority migration restores the selected approved supplier gate for **every active SKU**, plus mandatory prices, complete content, QA and verified media. The existing authenticated publication RPC requires administrator authority, locks evidence during the decision, and atomically records the actor and published state. Repeated successful requests do not duplicate the audit event. A separate operator-authorized readiness RPC returns only a boolean. Browser roles cannot directly mutate the product or evidence tables.

Before rollout, reconcile pre-existing published records, pending Commerce OS migrations, service-role grant requirements, and the actual migration ledger. This is a point-in-time approval gate, not an automatic suspension system after supplier/media evidence changes. SQL fixture: `supabase/tests/commerce_publication_authority.sql` (disposable database only).

### Private product operations

Open a product detail and follow **Manage product**. Operators can edit private content and create/update private SKUs and integer minor-unit prices; existing SKU identity and currency cannot be silently reassigned. Edits invalidate affected QA approvals. A version check rejects stale forms. Administrators record each QA gate with a genuine human evidence reference and reason; final review checks all database gates, then a separate version-bound publication command requires administrator authority. The actual supplier and media records must already exist; this does not fabricate evidence or create a supplier onboarding system. Published products require a different revision/suspension workflow.

The new route depends on the publication authority migration, caller-bound platform authorization wrappers, and relevant catalog read grants. Reconcile PR #163 and other overlapping changes before deployment. SQL fixtures are rollback-only and must be run in an isolated project, never production. No live product is created or published by these changes.

### Supplier intake and selection

The private Manage product route records real suppliers for review, allows administrators to approve a supplier with a human evidence note, and maps an approved supplier and an actual quoted minor-unit cost to a specific SKU. Selection is scoped to a private product, invalidates earlier sourcing/sample/quality/media/economics/shipping/returns/price attestations and records actor-bound audit evidence. This is human-reviewed intake, not independent external supplier verification. Supplier suspension, published product revision, media privacy and operational fulfillment remain separately governed tasks.

### Private media intake

New uploads use a separate **private** Supabase bucket within the same canonical backend. The Admin upload action accepts a single supported raster image and requires meaningful alt text. The authenticated database command verifies the object path and existence, persists blocked review state and actor-bound audit, and resets media/final QA. Admin-only evidence review is separate. The Shop image route uses anonymous catalog RLS before trusted storage read; Admin preview requires platform operator authority. No direct public object URLs are issued for new assets. Existing public bucket and published URLs are unchanged pending authorized review; possible orphan files after uncertain database writes remain private for reconciliation. Image signature checks are not full decoding or resolution verification. Complete Storage API and preview/production testing are required before rollout.

### Commerce operations control

`/commerce/operations` reads persisted operational exceptions, inventory levels by location, recent stock holds, open fulfillments, open returns and open purchase orders through the server-only authority client after operator authorization. Commands (exception triage, stock count, fulfillment transition, return decision, reconciliation, releasing expired holds) run as the operator's own session against governed RPCs that re-check authority and the expected current state, and write audit evidence. Location setup, supplier verification, purchase order creation and receiving, and return receiving are database commands without screens yet (DEFERRED). See [commerce operations reference engineering](../../docs/reference-engineering/commerce-operations.md).
