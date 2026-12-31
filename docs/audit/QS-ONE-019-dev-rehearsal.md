# QS-ONE-019 | Dev commerce rehearsal

PR #213 uses a second, disposable database job to test the transition from the observed Dev schema. The original clean installation job runs independently. Neither job connects to hosted infrastructure for database work.

## Evidence boundary

On 28 December 2026 the read-only [schema query](../../scripts/db/dev-commerce/schema.sql) returned 193 groups from Dev. It covers selected public commerce, platform and Account relations, column definitions, constraints, indexes, triggers, policies, table privileges and selected public and private routines including API execute privileges. The [readiness report](../../scripts/db/commerce-readiness.sql) returned 27 findings.

The runner compares SHA-256 digests of sorted, newline-terminated UTF-8 rows with pipe separators. The reference values are fixed in [rehearse.py](../../scripts/db/dev-commerce/rehearse.py). A different digest fails the job. Investigate differences against the named target before revising the baseline. CI uses only repository DDL and synthetic records.

These checks omit unrelated schemas, role membership, some defaults, object ownership, hosted Auth, Storage service behavior, other platform configuration and actual customer data. Matching the digests cannot establish full database equivalence or application readiness.

## Transition under test

1. Build the observed slice using the explicit baseline versions and local grant adjustments. Exclude historical catalog seeds. Preserve the source migrations unchanged.
2. Add 18 synthetic public records and two local Auth users, comparing all 27 original public tables in the selected scope, including two legacy departments, a control product, pending media, supplier and saved-product links, and a linked order, payment and fulfillment. Two private product slugs match the department regression's existing identifiers. All records are synthetic.
3. Apply the selected forward changes in a single transaction. Skip the historic media promotion, intermediate catalog and sample merchandise. Apply the hardened projection and publication controls, department normalization, supplier and private media commands, payment ledger and final function corrections. No intermediate definitions are committed.
4. Inject a deliberate SQL exception after the final change. Reconnect and compare the baseline schema, readiness findings, bucket and policy markers and all fixture records. This tests transaction abort only. It does not prove a post-commit restore.
5. Repeat with a commit. Require zero readiness findings and both storage markers. Check the original values and relationships, allowing only the two department mappings and their update timestamps. Confirm legacy media remains unverified and unpublished and anonymous catalog access returns no rows.
6. Run the SQL regressions and [Admin to Shop lifecycle](../../scripts/db/commerce-lifecycle.mjs) against that same database. Stripe responses and identities are local fixtures.

## QS-ONE-020 | Identity and audit preservation

The original 14-record [rehearsal](https://github.com/quinceforge/quincestone/actions/runs/52312083286/job/161784940683) covered an unlinked customer. The expanded fixture includes a customer who also has a separate platform role, a customer without that role and audit events with and without an actor. It contains no hosted identifiers or personal data.

[Authority checks](../../scripts/db/dev-commerce/authority.sql) exercise both synthetic subjects before the transition, after the forced abort and after commit. The ordinary customer cannot inherit a platform role or query the reviewer's authority. Deactivating the reviewer's role within a rolled-back transaction must deny both platform checks while the customer's identity stays the same. The snapshot covers every original public table in scope, including initially empty tables. It compares customer links, platform roles, audit metadata and the original commerce records. It does not copy Auth credentials or test hosted session issuance.

## Hosted gate remains closed

The rehearsal is test infrastructure. Never execute it on a hosted project or register the selected versions as applied migrations. The [single-backend policy](../03_ONE_QUINCESTONE_BACKEND.md) requires explicit resolution of the Dev target before any hosted write.

Require a fresh target comparison, data and dependency review, a verified restorable backup, independently reviewed forward SQL and owner authorization. Keep PR #213 in draft pending [protected runtime verification](QS-OSS-021-runtime-acceptance.md) on the exact source, including distinct authenticated roles, private object upload and withdrawal, and a test-mode checkout. Independent human acceptance and release approval remain separate decisions.
