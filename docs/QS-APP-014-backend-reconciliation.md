# QS-APP-014 — controlled backend reconciliation

## Scope and authority

Candidate source only. Reconcile the complete QS-UNIFIED-001 and QS-APP-012 chain with the canonical main brand revision, preserve the historical Shop recovery candidate, keep all sandbox and feature admission unchanged, and prevent deployment from the isolated review branch. No hosted migration, history repair, credentials, feature enablement, payment or deployment is authorized by this document.

The source anchor for the expanded App is `30365b42e0e717f8266be2fb43b6ac54d53e8b8c`; canonical main input `7b6e52f7e48c5d9bc8abbb426941a2ad834aeb9e`. The separately accepted historical recovery candidate `11f2c08772aa2a1f7901fb3bff6c87ea5de470d6` is untouched. The new merge commit exists only on the isolated draft branch.

## Verified source inventory and controlled sequence

`scripts/db/qs-app-014-migration-manifest.json` locks the 38 affected source migrations and the three historical QDE prerequisites. The manifest is an evidence inventory, **not** a list to apply. The normal disposable replay now checks the exact inventory and the App readiness SQL. No source migration bytes are edited.

1. Collect a fresh read-only target history, relation/function signature, column, constraint, ACL, RLS/policy and trigger snapshot. Verify approved Dev project identity, not production. Do not publish live metadata in the public repository. Bind the private snapshot and fresh backup/restore evidence to exact candidate SHA.
2. Classify each source migration as exact ledger label, same-name/different-version, missing history, or overlapping objects. Names or versions alone are not proof of equivalent SQL. Compare effective definitions, data preservation, dependencies and caller authority. No history repair based on labels.
3. Rehearse the reconciliation in a disposable database reflecting the verified Dev baseline. Account/workspace/customer and Shop payment-ledger prerequisites precede the QDE graph and transactional/negotiation foundation (`20260915001453`, `20260915003926`, `20260915004800`). The historical and canonical payment-ledger migrations must be reconciled together, not independently replayed against an existing ledger. Do not import production or customer data.
4. Only after the baseline is proven, rehearse governed QDE mutations `20261231000100`, negotiation integrity `20261231000200`, opportunity pipeline `20261231042142`, decision idempotency `20261231042552`, commercial review `20261231043952`, sandbox payment `20261231044950`, execution `20261231050035`, and financial intelligence `20261231050652`. Corporate intake `20261231000300` has its own prerequisites and must be qualified as part of the integrated release, not silently omitted. The sandbox admission row stays unseeded.
5. Prove positive and negative isolation, RLS, exact RPC caller grants, idempotency and replay; validate rollback on a separate disposable target. Only then present the exact forward SQL blobs, dependency and preservation receipt, target identity and explicit Dev-only authorization for review. Any drift or failed gate blocks mutation.
6. After approval, apply only the independently accepted Dev sequence, verify structural readiness, runtime identity and end-to-end journeys; stop on unexpected drift. Production requires a separate recovery and release decision.

## Readiness contract

`scripts/db/qs-app-readiness.sql` returns schema object names and problems only; an empty result is necessary but not sufficient. It checks the App public and private data boundaries, dependencies, RLS, write privileges (including column grants), and exact RPC signatures/caller grants. It does not prove membership policies, function bodies, workflow behavior, payment settlement, or live readiness. Run all regression/concurrency tests and hosted isolation/E2E tests separately.

The repository's replay runner is intentionally loopback-only. Its green result proves a clean source replay; it is not a hosted schema reconciliation or authorization. No secret-bearing workflow is introduced.

## Release blockers

- Exact final-head CI, independent Artemis acceptance, and owner approval.
- Verified Dev-specific baseline reconciliation, tested forward and rollback plan, protected recovery, and hosted E2E.
- Real-commercial approval, payment/refund/dispute/delivery qualification, and production domain mapping.
- Separate main merge and production migration/deployment authorization under QS-ART-007.

Retain earlier draft PRs and recovery candidate until independent review and owner disposition.

## QS-APP-014.1 — source qualification remediation

- SHA-256 verifies the exact migration bytes; the original Git blob IDs remain traceable provenance. All 41 source blobs were rechecked using native Git before deriving SHA-256 digests. A mutated-byte test must fail closed.
- Disposable PostgREST startup verifies the local gateway login, retains bounded redacted container diagnostics, and permits at most one restart prior to the signed commerce lifecycle. It never retries application assertion failure, relaxes network/capability boundaries, or accesses hosted projects.
- Local mock cases cover successful startup, one retry, exhausted retry, application assertion failure, cleanup, credential masking and non-loopback refusal. Actual container startup and full exact-head CI must still succeed; the prior startup failure was not conclusively diagnosed.
