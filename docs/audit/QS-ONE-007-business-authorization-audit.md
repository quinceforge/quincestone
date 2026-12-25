# QS-ONE-007 — Business App authorization and journey inspection

Status: SECURITY GAP IDENTIFIED / release HOLD. No code merge or production change.

## Verified on current main
- apps/app/src/app/business/[workspace]/layout.tsx checks signed-in identity and getAuthorizedBusinessBySlug(slug) before rendering.
- apps/app/src/app/business/[workspace]/page.tsx checks authorized slug and reads business context, Edge installation count and demand interaction count.
- apps/app/src/app/business/[workspace]/setup/page.tsx has a server action calling saveBusinessContext.
- apps/app/src/app/api/human-reviews/[id]/route.ts checks current workspace and owner/admin role.
- apps/app/src/lib/workspace-context.ts selects the earliest workspace membership using order(created_at).limit(1).maybeSingle(), with no explicit workspace selection. This is dangerous for legacy unscoped Business endpoints when a user belongs to multiple workspaces.
- Open PR #212 explicitly targets fail-closed workspace selection for zero/one/many membership; it is not yet accepted/merged.

## Mandatory correction
- No unscoped mutating API may silently use the first workspace membership. Require explicit authorized workspace identity or fail closed and direct multi-workspace users to the Business directory.
- Compare PR #212 exact source and tests with main before adopting; do not independently copy unreviewed auth logic.
- Audit every consumer of getCurrentWorkspace() for wrong-tenant behavior, especially human review and Edge routes.
- Test no membership, single membership, multiple memberships, forged workspace, owner/admin/member, and cross-tenant record IDs.
- Complete Business journey: workspace -> persisted setup -> Edge -> demand -> qualification -> human review -> authorized action -> durable outcome -> return. Existence of a route alone is insufficient.

## Separate production gates
- Admin/Shop PR #213 has independent payment/migration lineage blockers.
- Corporate PR #152 and QVS acceptance must not change Business authorization.
- Require exact-source CI, database RLS tests, runtime evidence, independent review and explicit owner release authorization.

Decision: BLOCKED pending PR #212 reconciliation and full route/permission tests.
