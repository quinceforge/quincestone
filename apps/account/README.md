# Quincestone Account — transitional compatibility

The approved target is the Personal context in [Quincestone App](../app/README.md). Preserve existing Account functionality, identities, records, callbacks and safe return routes until journey parity, isolation, redirects, rollback and independent acceptance are verified and retirement is explicitly authorized. No deletion or routing change is implied by this document.

`apps/account` is the Next.js individual identity and relationship surface for authentication, profile, security, preferences, notifications, addresses, saved items, purchases/orders and support.

Account may return an authenticated person to Shop, Deals or Business OS through named allowlisted destinations and relative continuations. Absolute and protocol-relative continuations are rejected. Authentication never grants business workspace or platform-admin authority.

Account uses the shared `quincestone` Supabase Auth identity and canonical person/customer records. It owns the individual relationship experience, not an independent backend; cross-product history is resolved from governed canonical identifiers and records.

Development: `pnpm --filter @quincestone/account dev`. Quality gate: `pnpm --filter @quincestone/account check`.

Deployment uses the app-local `vercel.json`; runtime status is tracked in [deployment evidence](../../docs/09_DEPLOYMENT_AND_ENVIRONMENTS.md). See [Identity and Access](../../docs/04_IDENTITY_AND_ACCESS.md) and [One Quincestone Backend](../../docs/03_ONE_QUINCESTONE_BACKEND.md).

### Customer relationship authority

Customer bootstrap is constrained to the authenticated identity and provider email; existing profile updates may change only name and phone on an active customer. Customer status and identity fields cannot be changed through ordinary authenticated Data API access. Account and the existing Business OS account routes keep their current query contracts.

Returns and return items are customer-readable only when the return, order and item ownership agree. Internal return notes and disposition are not customer-readable; direct client mutations are disabled. A return request or transition workflow requires separately governed commands and audit evidence. The trusted service-role reconciliation path is unchanged. This is a migration-backed source contract, not evidence that deployed permissions have changed.

Before applying the migration, inspect deployed grants, existing inconsistent return/order/customer links and customer identity/status anomalies; reconcile only from trusted evidence under separate approval. No historical data is deleted or rewritten by the migration. Cross-subdomain sessions remain a separate identity architecture and runtime verification task.
