# QS-UNIFIED-001 • Integration record

Draft only. The customer outcome is continuity from discovery through a verified commercial outcome and ongoing support. The six target applications share a single Supabase identity, migration history and operational records. The legacy Account remains in service. The API is the versioned integration boundary. It does not own a second database. Existing server handlers must keep privileged work outside the browser. See [the source register](sources.md) for the initial 80 PR heads.

|Area|Source status|Missing acceptance evidence|
|---|---|---|
|Corporate and Insight|IMPLEMENTED gateway, challenge verification, receipt replay, review and session checks|BLOCKED hosted challenge, owned paid report and service delivery|
|App and Account|IMPLEMENTED Personal links and membership-bound Business context|BLOCKED cross-host sign-in continuity, notifications, full invoice and support journey|
|Business|IMPLEMENTED workspace setup and existing operational routes|BLOCKED proposal execution and measured outcomes across all six stages|
|Deals|IMPLEMENTED scoped records, versioned terms, assigned decisions and audit|BLOCKED supplier comparison, onboarding counterparties, settlement and procurement|
|Retail|IMPLEMENTED catalogue, bag, payment and fulfillment controls from #238|BLOCKED stock, usage rights and delivery qualification, signed end-to-end provider evidence|
|Admin|IMPLEMENTED assessment review, sourcing, dispatch and margin entry points|BLOCKED full relationship, dispute, expenses and realized-profit reconciliation|
|API, security and data|IMPLEMENTED incremental SQL and isolated regressions|BLOCKED complete ledger rehearsal, independent security and recovery parity|

## Review boundaries

The Deals source uses #179's two negotiation migrations under new forward versions. Its separate wide grant migration is excluded. Corporate uses the existing assessment_payload and human review record. The gateway adds idempotency receipts and abuse controls. It does not issue an entitlement. Legacy public form callers including Shop remain a separate abuse-control review item. Keep the new Corporate intake and payment switches off until provider qualification. Deals uses host-local sessions against the same identity authority. Never copy tokens between domains. Enable QUINCESTONE_DEALS_LINKS_ENABLED only after validating the dedicated domain and session journey.

## Release sequence

1. Freeze the reviewed head, compare every applied migration name and blob, and inventory existing grants. Recheck #219 independently. Require a retained encrypted backup with matching role, row, sequence, ledger and catalog evidence. A prior failed restore is unusable.
2. Replay the entire ledger on a disposable compatible database, including concurrent rejection paths, legacy contracts and recovery. Reconcile the 29 historically pending migrations and all five forward additions in the inspected unified candidate against current hosted state; the historical count is not a fresh hosted-ledger observation. Never rewrite prior history.
3. Require independent exact-commit CI and security review, five-width journey evidence and accessibility review. Test mismatched identities, unauthorized roles, stale quotes, replay, failed fulfillment and refunds. Resolve provider and marketplace evidence before any exposure.
4. Obtain explicit owner approval for production operations. Sequence approved data changes before dependent code. Keep listings and supplier spending disabled until each SKU, cost, rights, delivery, notification and payment check is signed off. Reconcile each order with net settled funds, returns and actual costs.
5. On drift or an operational mismatch stop new intake, checkout and purchasing, preserve provider events and reconcile in-flight work. Revert applications only to schema-compatible releases. Database recovery requires a separate reviewed restore decision.


## QS-UNIFIED-002 • Source reconciliation checkpoint (2026-12-31)

Evidence is scoped to inspected integration head `06b14d499e1ae76a4531d753ea011cb527704e13` and main `7b6e52f7e48c5d9bc8abbb426941a2ad834aeb9e`. This checkpoint is not independent acceptance or release authority.

- PR #219's immutable candidate remains `11f2c08772aa2a1f7901fb3bff6c87ea5de470d6`; GitHub records the PR as merged. The unified candidate is 140 commits ahead and one commit behind main, with the recovery candidate as the comparison merge base.
- Every one of the 99 paths changed between the recovery candidate and current main was compared by Git blob identity with the inspected integration head. 88 match exactly (43 text and 45 PNG/ICO files). Eleven textual differences were reviewed: seven Vercel configurations add branch deployment exclusions, the Admin and App shells add or adjust navigation, Deals exposes Account access while retaining the Trust footer link, and the shared brand CSS adds Corporate-scoped institutional tokens. Preserve these differences rather than overwriting them with main.
- All 29 pre-December-31 migration paths in the unified PR file list match the immutable recovery candidate by exact blob SHA. Five newer migration files introduce governed negotiation, Corporate intake, opportunity pipeline and decision-idempotency contracts. Their presence is not proof of hosted compatibility or full-ledger replay.
- Corporate checkout creation remains disabled. Status verification checks explicit provider mode, payment status, assessment reference and line-item binding, and returns a minimal status. Intake requires explicit configuration, origin, challenge and quota checks before its service RPC. These static findings need full negative-path and privilege-boundary tests.
- On the inspected head, GitHub returned no pull-request or push workflow runs and no independent PR reviews. Do not infer passing CI from #219, #235 or other ancestors. Require Quality, Artemis Security, Artemis Proof, controlled-width, full database replay/lineage, and relevant browser journeys at the final exact candidate. Recovery-only rehearsal allowlists do not automatically qualify this branch.
- Vercel's existing www domain resolves to READY production deployment `dpl_J5mLxAAcHvD1APDsGJHuh1U3RJ3t` at source `41ff8cd9232b86b5be72d29e636e8131eab48c99`. The apex is configured for 308 to www; a live browser confirmed the redirect and the older apex canonical URL. The inspected source's SEO helper uses www. No production operation is authorized by this checkpoint.

### Remaining acceptance gates

1. Reconcile commit ancestry with the current approved main using an authenticated working tree and review the resulting exact diff; no merge into main. The capped comparison listing is not sufficient to qualify all 425 PR paths.
2. Verify complete migration and grant lineage, including RLS, concurrent revocation, idempotency, stale offers, cross-workspace access and payment failure/recovery against a disposable environment. Do not apply hosted migrations.
3. Obtain exact-final-head CI results and independent technical acceptance, then separate owner authorization before any merge or deployment.
