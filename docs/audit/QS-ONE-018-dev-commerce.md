# QS-ONE-018 • Dev reconciliation and commerce lifecycle

**Hosted acceptance is BLOCKED.** This work stays on draft PR #213. Nothing here authorizes a hosted migration, merge, real payment or supplier order.

## Dev baseline on 28 December 2026

Read-only inspection of `quincestone dev` found 31 migration records. Compared with the 89 files on `a9b05b5817b65386f1d901d4fafe794d28dfba3f`, four matched version and name, eight more matched by name only and 19 were Dev-specific. Matching names do not establish equivalent SQL. This is a divergent baseline. Applying a numeric suffix of the canonical migrations or marking the other files applied would be unsafe.

[Read-only commerce readiness](../../scripts/db/commerce-readiness.sql) reported 21 unmet checks in Dev.

| Count | Gap |
| ---: | --- |
| 3 | Missing product content, Stripe event and payment review tables |
| 13 | Missing draft, editing, SKU, supplier, private media, publication and payment functions |
| 4 | Missing service-role reads on product QA, product media, suppliers and supplier mappings |
| 1 | Missing private product media bucket |

This check examines metadata and bucket configuration. It does not certify policies, data compatibility or the hosted application. Use the full existing SQL suite and runtime matrix as well.

## Disposable verification

The database workflow runs the same readiness report against a clean replay, followed by [the lifecycle test](../../scripts/db/commerce-lifecycle.mjs). The runner uses loopback PostgREST, synthetic local identities and the actual Admin form parsers, publication functions, Shop catalog, checkout and webhook handlers. It checks that a private product stays hidden until approved and that a single verified payment creates exactly one fulfillment requirement even on replay. A changed replay must enter review. Media withdrawal must leave the product available without the withdrawn asset.

Image metadata, stock, test users and Stripe session responses are fixtures. The test neither uploads an actual image nor contacts Stripe or CJ. It does not exercise hosted Auth or browser sessions.

## Before any hosted work

1. Obtain explicit authority for the named Dev target under the repository's single-backend rule. Keep production isolated. Confirm a restorable backup and preserve existing records.
2. Compare actual columns, constraints, grants, policies, function bodies and data against a clean replay. Rehearse only the reviewed forward changes on a disposable copy of the Dev baseline. Avoid replaying historic seeds or replacing Dev history.
3. Require a clean metadata report, data preservation and regression checks. Verify a protected preview tied to the exact candidate with distinct operator and administrator sessions, real private storage upload and withdrawal, and test-mode checkout.
4. Record independent human acceptance separately. The [runtime register](QS-OSS-021-runtime-acceptance.md) remains open.
