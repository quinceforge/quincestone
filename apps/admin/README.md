# Quincestone Admin

`apps/admin` is the internal control plane through which Quincestone operates Quincestone: platform health, assessment review, product/commerce/deal governance, Human Review, evidence, publication, provider and security controls, analytics and support operations.

No customer access is implied. Platform-operator authority must be independently established server-side and must never be inferred from individual authentication or ordinary workspace membership.

Admin uses audited server-side commands against the shared `quincestone` Supabase backend. It owns internal control, not a separate operator database; platform authority remains independently verified and product mutations remain governed and traceable.

Development: `pnpm --filter @quincestone/admin dev`. Quality gate: `pnpm --filter @quincestone/admin check`.

The current shell is fail-closed where verified operator authority is unavailable. See [Admin control plane](../../docs/18_ADMIN_CONTROL_PLANE.md), [One Quincestone Backend](../../docs/03_ONE_QUINCESTONE_BACKEND.md), and the [canonical architecture](../../docs/00_COMPANY_ARCHITECTURE.md).

### Private product creation

The candidate `/commerce/products/new` workflow accepts an authenticated platform operator, validates product identity/content and optional variant SKU/currency/integer minor-unit price, then calls `commerce_create_product_draft`. One database transaction creates a research/private/draft product, blocked QA, initial content, optional inactive variant and actor-bound audit event. Duplicate slug/SKU fails atomically; on an uncertain response, check the product list rather than repeatedly creating drafts. The UI never writes an approval, supplier evidence, inventory or publication state.

All five canonical departments are now selectable after the canonical department migration and the follow-up draft RPC migration. Older clients may still submit home-outdoor/companion; the server normalizes to home/pet. Deploy database migrations before this UI; reconcile #166 before rollout. The existing platform role RPC wrapper (#159) and the correct project migration ledger must be reconciled before runtime verification. No production product creation or publication is authorized by this work. The existing publication gate must separately recover supplier mapping enforcement (dropped by later tracked gate definitions); full content editing, variant updates, supplier/QA approvals and publication remain separate tasks.
