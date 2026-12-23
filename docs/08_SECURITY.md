# Quincestone — Security & Trust

## Public Edge channels

The public gateway requires an active installation, an exact allowed Origin, bounded input, a client-generated idempotency key and durable rate-limit capacity. OPTIONS performs the same installation/origin validation and grants no authority. Responses exclude workspace IDs, policies, knowledge content, traces, operator notes and credentials. Raw client addresses are not persisted; only a one-way request-window fingerprint is stored. Origin is defense in depth, not authentication. The public key and opaque session/idempotency identifiers confer no authority. Replays must match the originating channel and request, including after a uniqueness race; a conflicting key returns 409 without disclosing record details. Public receipts use fixed text rather than persisted outcome content. Intake processing is a database state machine whose side effects commit in one transaction, so a crash leaves no partial trace or review and a retry resumes it; installation revocation is re-checked under a row lock at receive, claim and completion. Rate limits are per client and installation-wide, enforced atomically in the database. The client address comes only from `CF-Connecting-IP`, never `X-Forwarded-For`. Intake state, claim tokens and rate-limit counters live in `private` tables with no grant to `anon`, `authenticated` or `service_role`; the Edge functions reach them only through service-role-executable functions, and SQL tests run as the real API roles prove browser roles cannot read, write or execute any of it. See [Edge architecture](06_EDGE_ARCHITECTURE.md). Hosted delivery of `CF-Connecting-IP` to Edge Functions, deployment and runtime verification remain release gates.

## Purpose

Security is an operating boundary, not a presentation feature. Authentication identifies a principal; server-side authorization determines what that principal may read or mutate.

## Authority boundaries

1. Authenticated principal — Supabase Auth establishes identity.
2. Server-side authorization — workspace membership and administrative authority are evaluated server-side/database-side.
3. Durable state — persisted workspace and interaction state is authoritative over browser state.
4. Policy — explicit policy decisions constrain proposed actions.
5. Human decision — required for consequential review boundaries.
6. Provider result — external execution is represented as completed only when the provider confirms it.
7. UI — presentation is never an authority source.

Browser-supplied workspace IDs, roles, customer identifiers, status fields, and action claims are selectors/input only and must not establish authorization.

## Human-review boundary

The draft governed decision migration keeps `public.decide_human_review` as a `SECURITY INVOKER` wrapper. A narrowly granted `SECURITY DEFINER` implementation in the non-exposed `private` schema validates the authenticated identity, the decision and reason, locks the review and owner/admin membership, and validates and locks the linked workspace interaction and trace before mutation.

The helper and wrapper are executable only by `authenticated` among API roles. The private helper's explicit checks are essential because it runs with its owner's privileges, not the caller's RLS context. Browser roles receive no direct review or action-execution write grants. The review, linked outcome, trace, canonical event and any authorized action are recorded within one database transaction. Authorization does not dispatch an external action.

The authenticated App route additionally checks selected-workspace scope. A separate runtime acceptance gate is required before enabling provider execution or promoting the draft migration. The committed SQL fixture tests member/outsider denial, invalid inputs, terminal review conflict and actor-bound authorization without dispatch.

## RLS doctrine

- Every exposed product table in the shared `quincestone` project requires RLS; authentication alone is never row authorization.
- Public browsers use publishable keys only. Secret and legacy service-role keys bypass RLS and are restricted to controlled trusted-server environments.
- Production workspace data requires RLS.
- Client roles receive only the minimum operations required by the product surface.
- Server-side writes are preferred for consequential mutations and event recording.
- Demo tables are not customer-data surfaces and remain inaccessible to browser roles unless an explicit public read policy is deliberately introduced.
- The canonical `events` ledger is readable only to authenticated workspace members and has no client write policy.

Workspace RLS policies call authorization helpers in the non-exposed `private` schema. The `authenticated` database role requires `USAGE` on that schema to resolve those helpers, while helper execution remains individually granted and row authority remains governed by membership-aware RLS. `anon` receives neither schema usage nor helper execution. Migration `20260923011806_grant_authenticated_private_schema_usage.sql` restores this namespace prerequisite without granting workspace membership, table access, or operator authority.

## Secret handling

Never expose or persist provider credentials in frontend code, browser storage, public configuration, logs, or Git history. This includes Supabase service-role credentials, Stripe secrets/webhook secrets, OAuth client secrets and refresh tokens, Resend API keys, and equivalent provider credentials.

Public environment variables may contain only intentionally public configuration.

The shared backend does not flatten authorization: Shop, Account, Business OS, Deals, and Admin retain least-privilege policies and separately authorized commands. Admin authority is never inferred from an authenticated session or workspace role. See [One Quincestone Backend](03_ONE_QUINCESTONE_BACKEND.md).

## Payment trust

Stripe is authoritative for payment state. The browser may request checkout and return from hosted checkout, but successful payment must be confirmed server-side against Stripe before paid onboarding or fulfillment is unlocked.

The Corporate assessment checkout return is a guest status lookup, not proof of customer identity or permission to access a workspace. Its payment-status API must return only payment state, reject unrelated Checkout Sessions, and prevent caching. Customer details and assessment references must not be returned from this unauthenticated endpoint. Any future access or onboarding mutation requires independent identity and ownership verification. The assessment price identifier used for lookup must match the checkout creation contract.

## Demo trust

Northstone Roofing is fictional demonstration content. Demo execution must not create real appointments, payments, messages, CRM records, or external operational side effects.

## Security review findings

The P10 review identified and addressed:

- The human-review function was hardened to `SECURITY INVOKER`, removing the `SECURITY DEFINER` privilege-escalation surface while preserving atomic authorization through the authenticated caller's RLS context.
- `appointment_requests`, `demo_events`, and `demo_interactions` have RLS enabled without client policies and have explicit PostgREST role privileges revoked; they remain server-side/demo infrastructure.
- Supabase Auth leaked-password protection remains an external dashboard configuration item because the connected database tooling does not expose that Auth security setting.

## Operational rule

Security changes must be reversible, least-privilege, and verified against the actual deployed database. A security warning is not considered resolved merely because application code claims an authorization check exists.
