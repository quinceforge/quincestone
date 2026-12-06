# Quincestone Admin

`apps/admin` is the internal control plane through which Quincestone operates Quincestone: platform health, assessment review, product/commerce/deal governance, Human Review, evidence, publication, provider and security controls, analytics and support operations.

No customer access is implied. Platform-operator authority must be independently established server-side and must never be inferred from individual authentication or ordinary workspace membership.

Admin uses audited server-side commands against the shared `quincestone` Supabase backend. It owns internal control, not a separate operator database; platform authority remains independently verified and product mutations remain governed and traceable.

Development: `pnpm --filter @quincestone/admin dev`. Quality gate: `pnpm --filter @quincestone/admin check`.

The current shell is fail-closed where verified operator authority is unavailable. See [Admin control plane](../../docs/18_ADMIN_CONTROL_PLANE.md), [One Quincestone Backend](../../docs/03_ONE_QUINCESTONE_BACKEND.md), and the [canonical architecture](../../docs/00_COMPANY_ARCHITECTURE.md).

### Publication authority

The additive commerce publication authority migration restores the selected approved supplier gate for **every active SKU**, plus mandatory prices, complete content, QA and verified media. The existing authenticated publication RPC requires administrator authority, locks evidence during the decision, and atomically records the actor and published state. Repeated successful requests do not duplicate the audit event. A separate operator-authorized readiness RPC returns only a boolean. Browser roles cannot directly mutate the product or evidence tables.

Before rollout, reconcile pre-existing published records, pending Commerce OS migrations, service-role grant requirements, and the actual migration ledger. This is a point-in-time approval gate, not an automatic suspension system after supplier/media evidence changes. SQL fixture: `supabase/tests/commerce_publication_authority.sql` (disposable database only).
