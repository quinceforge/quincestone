# QS-ONE-009 — Unscoped Business API dependency inventory

Status: security fix staged, runtime acceptance pending.

The source search identified these consumers of getCurrentWorkspace(): apps/app/src/app/api/edge/run/route.ts, api/interactions/run/route.ts, api/edge/installations/route.ts, api/edge/installations/[id]/route.ts, api/human-reviews/[id]/route.ts, dashboard, command-center, policies, knowledge, operations, intelligence interactions/traces, escalations, onboarding/status, and workspace modules.

## Verified high-risk API paths
- POST /api/edge/run — executes Edge interaction using current workspace context.
- POST /api/interactions/run — creates or executes customer interaction with workspace context.
- GET/POST /api/edge/installations — reads or creates Edge installation.
- PATCH /api/human-reviews/[id] — owner/admin decision and mutation.
- Other paths require targeted code review and tests before claiming full coverage.

## Candidate repair
PR #214 stages PR #212's resolveUnscopedWorkspace() and getCurrentWorkspace() change. It limits membership lookup to two and returns null for multiple memberships, rather than silently choosing the first. This is a fail-closed compatibility step, not full explicit workspace routing.

## Remaining work
1. Verify zero/one/multiple workspace tests and API behavior at exact source commit.
2. Replace legacy unscoped endpoints with explicit authorized workspace route context where user experience requires multi-business operation; never trust an arbitrary client-supplied workspace ID.
3. For each mutating endpoint verify role, object ownership, RLS, idempotency and audit.
4. Independently test cross-tenant IDs and malformed inputs with a disposable database.
5. Ensure multi-workspace users see a clear Business directory/selection route rather than confusing generic unauthorized errors.
6. Complete demand -> human review -> action -> durable outcome E2E.

No merge, production deployment or schema mutation authorized.
