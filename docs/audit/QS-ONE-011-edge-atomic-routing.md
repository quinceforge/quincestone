# QS-ONE-011 — Atomic Edge workspace routing migration

Status: INTEGRATION BLOCKED / no production change.

## Verified source dependency
- EdgeInstallationsPanel calls GET and POST /api/edge/installations without workspace scope, and PATCH /api/edge/installations/[id] without workspace scope.
- Existing getCurrentWorkspace() on PR #214 is staged to fail closed for multiple memberships, preventing silent first-tenant selection.
- A standalone server-only API change was reverted in the audit branch because it would break the existing client. The new explicit-workspace-authority.ts remains available for the complete migration.

## Required atomic implementation
1. Resolve an authorized workspace from a server-verified route slug and pass that slug into EdgeInstallationsPanel from its parent.
2. Update all GET/POST/PATCH client calls to use a scoped route or explicit slug.
3. Verify every API request's authenticated membership, role, record workspace_id and RLS. Never accept a client workspace ID as authority.
4. Add negative tests for forged slugs, cross-workspace installation IDs, zero/one/multiple memberships, and owner/admin/member permissions.
5. Update other operational APIs (interactions, human reviews, Edge run) only with their callers in the same change unit.
6. Run full App Quality, Artemis and runtime tests; independent review before merge.

Release HOLD. No production migration, deployment, merge or authorization to execute cross-tenant writes.
