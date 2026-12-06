# P18 — Admin Control Plane

Admin controls Quincestone through separately authorized, audited server commands against the shared `quincestone` Supabase backend. It does not own a separate database, and ordinary Account or workspace authority cannot cross this boundary. See [One Quincestone Backend](03_ONE_QUINCESTONE_BACKEND.md).

## Purpose

Establish a distinct Quincestone platform-administration application. The control plane governs Quincestone itself; it does not operate as a customer workspace and does not inherit workspace-admin privileges.

## Authority boundary

- Customer workspace roles remain `owner`, `admin`, and `member`.
- A workspace role is never sufficient for platform administration or commerce operations.
- Platform authority is represented independently by `platform_admins`.
- The caller-bound public role RPCs delegate to the existing private helpers, using only the verified caller identity. They return false for another identity, inactive operators and ordinary users. Only authenticated clients can execute them; browser roles have no direct platform authority/audit table privileges. The audit RPC independently requires active administrator authority. No role is seeded by the RPC migration; deployment and authorized administrator provisioning remain separate release gates.
- `admin` may govern the platform; `operator` is reserved for operational workflows.
- Platform authority also requires a multi-factor session: the private helpers, and every policy and RPC built on them, require `aal = aal2` in the verified JWT and answer only for the caller. Admin routes role holders in an aal1 session to `/mfa` (Supabase TOTP) and rejects them server-side.
- Platform roles change only through `grant_platform_role` / `revoke_platform_role` (active admin, aal2, reason). Operators cannot change roles, no API role can write `platform_admins`, and the last active administrator cannot be removed by any path.
- Every platform role change and privileged RPC writes its `platform_audit_events` row in the same transaction; audit rows are append-only for every role.
- Enrolment, recovery, the initial administrator bootstrap and the external references are documented in [Admin authority](reference-engineering/admin-authority.md).
- Platform membership is checked server-side through private authority functions.
- No service-role key, administrator seed identity, supplier credential or client-side authorization flag belongs in the browser.
- When platform authority is unavailable, the admin surface fails closed and exposes no privileged tenant or commerce data.

## Commerce operations

The admin surface now includes `/commerce`, a server-rendered operational console for:

- product inventory and lifecycle;
- product QA and launch gates;
- order counts and order authority;
- fulfillment queues;
- return queues;
- supplier-fulfillment operating boundaries.

The console derives state from the commerce schema and requires platform operator authority before loading privileged records.

## Product launch gate

A product cannot be published merely because an operator edits its status. Database enforcement requires sourcing verification, exact SKU, approved sample, quality/functional/packaging pass, media rights, economics, shipping terms, returns/warranty, price, content and final decision readiness plus an active priced variant.

## Release state

The P18 platform authority model is implemented and deployed in Supabase. The initial administrator remains intentionally unseeded until explicit bootstrap approval. This is a security boundary, not a missing feature. The approved bootstrap path is `scripts/db/bootstrap-platform-admin.sql`, run once by a database operator with direct access and an approval record; no migration seeds an administrator.

Commerce infrastructure is additive and preserves the existing workspace, Edge, human-review and event boundaries.
