# QS-APP-003.4 — Canonical customer directory and persistence reconciliation

## Outcome and boundaries

Baseline 56459ae3bf8efa6e9c01d26cc36e5d51a1deb2a9 (draft PR #243 targeting #240). Scope: persistent customer directory read path, using existing RLS and column grants, no new roles, no hosted migrations or credential changes. Rollback: revert this source slice; no data was modified. Independent acceptance, responsive/hosted runtime proof, and production release remain pending.

## Read-only hosted schema evidence (2026-12-30)

- Production project named `quincestone` and the separate existing Dev project named `quincestone dev` both have RLS-enabled `public.customers`, with id, workspace_id, full_name, email, phone, metadata and timestamps. Both link customers to workspaces, interactions, traces and human reviews.
- **Do not create `business_customers`.** Supersedes the earlier speculative duplicate-table design. `commerce_customers` remains the separate existing Shop/account relationship model; do not merge these records without governed identity reconciliation.
- Database metadata queries confirmed the authenticated SELECT policy on customers uses `private.is_workspace_member(workspace_id)` in both projects. Dev grants SELECT on id, workspace_id, full_name, email; production currently grants none of those columns. Neither grants authenticated INSERT on full_name. The existing source migration `20261219121751_qs_build_007_workspace_member_read_contract.sql` restores exactly those read grants; the source email repair `20261219130748_qs_build_007_customer_email_contract.sql` is reflected in Dev but not production.
- Existing source migration `20261220003700_edge_atomic_customer_intake.sql` defines a service-only atomic customer resolution/intake function and existing per-workspace email deduplication. Preserve that authority; do not grant browser INSERT or invent a parallel customer write path.
- Production has `deals`, `deal_participants`, `deal_offers`, `deal_terms`, `deal_decisions`, `deal_events`; Dev metadata did not contain those tables. Neither project has a dedicated opportunity table. An opportunity record is not the same as a negotiated agreement; reconcile the existing QDE contracts and recovery candidate before any new schema.

## Implemented source

- Customer directory uses authenticated server client, verified membership for the workspace slug, explicit workspace filter, exact count, deterministic ordering, 50-record pagination and only the granted fields. No service key or privileged fallback. Real empty and failed states are separate.
- Accessible route and Business navigation links. No fake records, no sales or revenue inferred.
- Mocked query tests cover unauthorized access, selected columns, tenant filtering, pagination, empty and permission error states. CI and live multi-tenant browser evidence must be recorded at final revision.

## Remaining write and release gates

1. Reconcile recovery candidate #219 and unified #240 against hosted migration history; verify Dev/production drift independently. Do not apply hosted migrations as part of this unit.
2. Reuse canonical customer service operation for authorized intake; any standalone customer create/update must be explicitly governed and audited, with no raw browser DML.
3. Design opportunity storage only after QDE source/Dev parity; enforce same-workspace customer FK, authorization, versioned transitions and idempotency in SQL. A won opportunity is not collected money.
4. Complete authorized customer create/update UI, opportunity and proposal journey, Deals App integration, and payment/work/outcome persistence.
5. Exact-head CI, database and role-isolation tests, responsive/accessibility and independent acceptance before production promotion. Production customer directory currently cannot succeed with its existing grants.
