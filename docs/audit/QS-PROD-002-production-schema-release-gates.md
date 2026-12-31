# QS-PROD-002 — Production schema compatibility and guarded release plan

Status: HOLD — source-only release preparation. No hosted migrations or deployments authorized.
Candidate PR: #213. Baseline exact SHA: b65800d6c3bfb538583c146d26dc3d1437f2fd7c.
Production project: quincestone (do not place credentials or secrets here).

## Read-only production observations (2026-12-25)
- Existing public.commerce_orders and public.commerce_payments tables.
- public.commerce_publish_product(uuid) exists.
- public.commerce_products_collection_check currently permits travel, drive, companion, home-outdoor.
- Recovered public.process_stripe_webhook_event(jsonb), public.commerce_create_product_draft(text,text,text,text,text,text,text,integer), and the payment event ledger are absent from production.
- These observations do not prove that the recovered SQL can be applied directly to live production.

## Critical sequencing
1. Reconcile production recovery gate against quinceforge/quincestone-release PR #7. Its successful synthetic restore is not an independently accepted real production backup/restore. Obtain explicit owner authorization for any production backup, restore, migration or release.
2. Collect a read-only schema diff, migration history and dependency/lock assessment for the exact production database revision. Check legacy collection rows and all Shop/Admin readers before taxonomy mutation. Avoid publishing or exposing unapproved products.
3. Review migration 20261206030000 through 20261207011000 in exact chronological order, including their dependencies on earlier migrations. Check object ownership, grants, trigger idempotency, transaction locks, rollback/forward-fix strategy and migration-history drift. Database replay in CI does not establish production compatibility.
4. Execute complete migrations and data-preserving tests in an isolated production-schema clone with synthetic records, never against the hosted database without approval. Verify canonical department aliases, product identity and existing rows, payment idempotency, out-of-order events, concurrent refunds, and fail-closed supplier/QA/media gates.
5. Review exact application and migration commit; require independent human sign-off, successful CI and backup/recovery evidence.
6. Only after explicit owner release authorization: perform guarded production migration with maintenance/rollback plan, verify live schema and smoke checks, then deploy exact tested Admin/Shop source with production-domain checks. No automatic merge, promotion or live checkout.
7. Keep original Vercel project IDs/domains and QVS identity; no Dev preview requirement.

## Release gates
- [x] Exact source candidate 5/5 CI success on b65800d6 (quality, database, Artemis security, Artemis Proof, preflight).
- [x] Read-only production legacy taxonomy and missing RPC evidence.
- [ ] Complete production migration history/diff and existing-data inventory.
- [ ] Independently accepted real backup and restore assurance.
- [ ] Production-schema-clone replay and data-preserving compatibility tests.
- [ ] Admin/Shop browser and payment E2E proof with synthetic transactions.
- [ ] Independent human approval of exact final commit.
- [ ] Explicit owner authorization for production migration and deployment.

Release decision: HOLD. No production mutation, merge or deployment.
