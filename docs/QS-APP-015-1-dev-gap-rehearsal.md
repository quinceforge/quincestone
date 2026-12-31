# QS-APP-015.1 — Disposable Dev-gap rehearsal

Source anchor: 07fa5053205418252b73d076cda6c88755b34b19 (PR #248). This stacked audit branch does not alter application source, migration SQL, tests, or the original release candidate. All eight Vercel configuration files explicitly disable deployment for the audit branch.

## Scope

The model is derived from tracked source, not a dump or schema clone of hosted Dev. It replays 81 of the 100 source migrations, withholding the 17 planned forward migrations and two historically superseded migrations solely for this model. This is not a migration-history repair. The modeled 45 structural gaps must match the previously observed gap categories and the source-selected forward files must match the existing exact-byte manifest.

The job starts a disposable loopback database, seeds 13 synthetic rows, snapshots selected catalog metadata and fixture contents, creates a synthetic-only data archive, deliberately aborts the forward sequence in one transaction, and checks rollback. It then commits the sequence and requires that readiness gaps close, prior rows remain intact and sandbox admission remains unseeded. A separate fresh local container reconstructs the model and restores that same archive using its SHA-256 and source-bound receipt. It repeats rollback and forward, then runs regression, concurrency and signed commerce tests.

## Acceptance limits

All results are pending CI and independent technical review. The restored model is not evidence of exact hosted schema parity, a hosted backup, or hosted rollback capability. Before any hosted Dev change, require catalog comparison, exact migration-history reconciliation, verified recovery arrangements, and explicit owner authorization. No live customer data, hosted credentials, migration dispatch, history repair, merge or deployment is authorized by this audit.
