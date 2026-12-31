# QS-APP-015.1 — Disposable Dev-gap rehearsal

Source anchor: 07fa5053205418252b73d076cda6c88755b34b19 (PR #248). This stacked audit branch does not alter application source, migration SQL, tests, or the original release candidate. All eight Vercel configuration files explicitly disable deployment for the audit branch.

## Scope

The model is derived from tracked source, not a dump or schema clone of hosted Dev. It replays 81 of the 100 source migrations, withholding the 17 planned forward migrations and two historically superseded migrations solely for this model. This is not a migration-history repair. The modeled 45 structural gaps must match the previously observed gap categories and the source-selected forward files must match the existing exact-byte manifest.

The job starts a disposable loopback database, seeds 13 synthetic rows, snapshots selected catalog metadata and fixture contents, creates a synthetic-only data archive, deliberately aborts the forward sequence in one transaction, and checks rollback. It then commits the sequence and requires that readiness gaps close, prior rows remain intact and sandbox admission remains unseeded. A separate fresh local container reconstructs the model and restores that same archive using its SHA-256 and source-bound receipt. It repeats rollback and forward, then runs regression, concurrency and signed commerce tests.

## Acceptance limits

All results are pending CI and independent technical review. The restored model is not evidence of exact hosted schema parity, a hosted backup, or hosted rollback capability. Before any hosted Dev change, require catalog comparison, exact migration-history reconciliation, verified recovery arrangements, and explicit owner authorization. No live customer data, hosted credentials, migration dispatch, history repair, merge or deployment is authorized by this audit.

## QS-APP-015.2 correction and comparison

The initial model reached all 45 expected gaps; the seeded owner rows collided with the existing workspace creation trigger. The fixture now requires automatic membership creation. Restore temporarily suspends only that named user trigger in one disposable transaction, with foreign keys and all other triggers active, restores the original membership IDs and rows, reenables the trigger and compares the complete selected catalog. The exact gap inventory is now checked, not just category counts. A read-only metadata query produces 36 fingerprints across nine baseline relations (columns, constraints, user triggers and RLS/policies) for comparison with hosted Dev. Fingerprints are diagnostic only; differences must be investigated before migration admission. Hosted history has 31 entries, distinct from the model's 81 source files; this is not history reconciliation or a hosted backup.

The second run matched the exact 45-gap inventory and emitted the baseline fingerprints. Read-only comparison returned 35/36 matches: the only difference in the selected nine-relation scope was workspace_members RLS/policies. Hosted SELECT uses direct auth.uid() and private.is_workspace_member(workspace_id) calls; source uses scalar subqueries from the tracked calendar RLS hardening. Other hosted schema elements and migration bytes were not proven equivalent. The second run then stopped at a malformed fixture delimiter before any rollback or restore proof; this correction uses an explicit named SQL delimiter. No hosted policy change, history update, or release is authorized.

## QS-APP-015.3: rollback harness and access-policy qualification

The third run created the synthetic archive and reached the final deliberate injected exception after all 17 migrations, but rejected the exit status associated with psql's final -c command. The final abort is now executed as a stdin script with verbose SQLSTATE verification: exactly one P0001 marker and exit 3 are required. Actual row, catalog and gap preservation are still mandatory after the abort. A new local transaction exercises both membership SELECT predicates against two owners, an ordinary member, a nonmember, and an authenticated context without a subject, plus anonymous privilege denial. It restores the original policy and rolls back its two temporary identities and membership; selected catalog and fixture rows must be identical after the test. It runs on the seeded baseline and after the forward sequence, including recovery mode. This is diagnostic behavioral evidence, not a hosted policy change or full hosted schema parity.
