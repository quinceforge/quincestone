# QS-ONE-018 • Dev reconciliation and commerce lifecycle

**Hosted acceptance is BLOCKED.** This work stays on draft PR #213. Nothing here authorizes a hosted migration, merge, real payment or supplier order.

## Dev baseline on 28 December 2026

Read-only inspection of `quincestone dev` found 31 migration records. Compared with the 89 files on `a9b05b5817b65386f1d901d4fafe794d28dfba3f`, four matched version and name, eight more matched by name only and 19 were Dev-specific. For all 12 named pairs, the single recorded SQL statement matched the corresponding file after normalizing CRLF and trimming boundary whitespace. This is a divergent baseline. Applying a numeric suffix of the canonical migrations or marking the other files applied would be unsafe.

[Read-only commerce readiness](../../scripts/db/commerce-readiness.sql) reported 27 unmet checks in Dev.

| Count | Gap |
| ---: | --- |
| 3 | Missing product content, Stripe event and payment review tables |
| 13 | Missing draft, editing, SKU, supplier, private media, publication and payment functions |
| 4 | Missing service-role reads on product QA, product media, suppliers and supplier mappings |
| 1 | Missing private product media bucket |
| 5 | 31 missing columns grouped by relation across media, catalog, payments, refunds and fulfillments |
| 1 | Legacy department constraint still admits only Drive, Travel, Companion and Home + Outdoor |

The read-only baseline counted zero products, variants, supplier mappings, media, orders, payments and fulfillments. These counts are limited to those relations. They do not authorize a reset or imply an empty database.

### Verified migration correspondence

| Name | Dev version | Repository version |
| --- | --- | --- |
| `qs_build_007_workspace_member_read_contract` | 20261219121751 | 20261219121751 |
| `qs_build_007_customer_email_contract` | 20261219130748 | 20261219130748 |
| `edge_intake_processing_state` | 20261220025547 | 20261207020000 |
| `edge_installation_rate_limits` | 20261220030212 | 20261207020100 |
| `revoke_unused_api_role_table_privileges` | 20261220030258 | 20261206150000 |
| `edge_atomic_customer_intake` | 20261220030335 | 20261220003700 |
| `edge_runtime_service_column_privileges` | 20261220030522 | 20261220030522 |
| `lock_rls_helper_execute_privileges` | 20261220030721 | 20260812172735 |
| `edge_actor_bound_app_receipt` | 20261220060031 | 20261220060031 |
| `action_execution_runtime` | 20261220154039 | 20260913043213 |
| `harden_action_execution_retry_gate` | 20261221013942 | 20261221011555 |
| `admin_platform_audit_api_write_boundary` | 20261221073622 | 20261221041328 |

### Dependency order for a disposable rehearsal

- Preserve the existing platform, workspace, identity and checkout foundations. Keep the original IDs. Compare policies and constraints independently from migration names.
- Reconcile the product content and media fields before rebuilding the catalog projection and the five-department constraint. Exclude the historic merchandising seed. Verify public reads with unpublished and withdrawn items.
- Reconcile role checks, the versioned draft and supplier commands, the private bucket and the publishing audit. Keep the Stripe ledger, binding and terminal replay checks together. Use the current final function bodies rather than rerunning overlapping historical definitions.
- Compare all prior counts, test non-commerce regressions, and verify rollback on an isolated copy. This order describes dependencies only. It is not executable migration SQL.

This check examines metadata and bucket configuration. It does not certify policies, data compatibility or the hosted application. Use the full existing SQL suite and runtime matrix as well.

## Version conflicts

The first PostgREST exercise timed out on a stale edit. The three explicit business conflicts used SQLSTATE 40001, which is reserved for retryable serialization failures. The forward-only function correction returns PT409 for stale edits, publication and media decisions. It preserves all 89 historical files and changes no data or grants. Verify both the database exception and HTTP 409. The hosted change remains pending.

The public projection deliberately excludes internal media source and approval fields. The readiness report checks their absence from the catalog and the required fields on the private tables.

## Disposable verification

The database workflow runs the same readiness report against a clean replay, followed by [the lifecycle test](../../scripts/db/commerce-lifecycle.mjs). The runner uses loopback PostgREST, synthetic local identities and the actual Admin form parsers, publication functions, Shop catalog, checkout and webhook handlers. It checks that a private product stays hidden until approved and that a single verified payment creates exactly one fulfillment requirement even on replay. A changed replay must enter review. Media withdrawal must leave the product available without the withdrawn asset.

Image metadata, stock, test users and Stripe session responses are fixtures. The test neither uploads an actual image nor contacts Stripe or CJ. It does not exercise hosted Auth or browser sessions.

## Before any hosted work

1. Obtain explicit authority for the named Dev target under the repository's single-backend rule. Keep production isolated. Confirm a restorable backup and preserve existing records.
2. Compare actual columns, constraints, grants, policies, function bodies and data against a clean replay. Rehearse only the reviewed forward changes on a disposable copy of the Dev baseline. Avoid replaying historic seeds or replacing Dev history.
3. Require a clean metadata report, data preservation and regression checks. Verify a protected preview tied to the exact candidate with distinct operator and administrator sessions, real private storage upload and withdrawal, and test-mode checkout.
4. Record independent human acceptance separately. The [runtime register](QS-OSS-021-runtime-acceptance.md) remains open.
