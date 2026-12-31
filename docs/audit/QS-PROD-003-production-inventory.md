# QS-PROD-003 — Read-only production inventory and recovery gate

Status: HOLD. Inspection date 2026-12-25. No production writes, migrations, deployments or merges.

## Verified source
- Candidate branch audit/qs-oss-004-admin-shop-reconciliation, PR #213.
- Previous exact commit ab9acb286c0824fe5ee5b1d9653835fbaad960d2: five completed successful CI workflows (quality, database, Artemis security, Artemis Proof, production preflight).
- Source is ahead of main; branch must be reverified after this report commit.

## Production read-only inventory
- supabase_migrations.schema_migrations: 62 versions; first 20260812143117; latest 20261020142141.
- public.commerce_products: 20 records; drive 8, home-outdoor 8, companion 2, travel 2.
- public.commerce_orders: 0 rows.
- public.commerce_payments: 0 rows.
- Existing RLS policies: commerce_products_ops, commerce_products_public_catalog, commerce_orders_ops, commerce_order_self, commerce_payments_ops, commerce_payment_self.
- Existing public.commerce_publish_product(uuid) function.
- Missing: recovered Stripe event ledger, public.process_stripe_webhook_event(jsonb), public.commerce_create_product_draft(text,text,text,text,text,text,text,integer).
- Existing product collection constraint: drive, travel, companion, home-outdoor. Proposed canonical values: drive, home, pet, travel, work.

## Data preservation and release checks
1. Inventory existing product ids, SKU references, variant/price/supplier/media foreign keys, publication status and RLS grants in a read-only snapshot; do not export personal/customer data into CI artifacts.
2. Verify migration history drift and all historical migrations, including preexisting managed RLS helper. Ensure production baseline and migration ordering are understood.
3. In a disposable production-schema clone with synthetic data, prove 20-to-20 product preservation and mapping: 8 drive, 8 home, 2 pet, 2 travel, 0 work. No identity, variant, media or supplier loss.
4. Verify the new RPC grants, security-definer search_path and actor authorization; compare to existing public.commerce_publish_product(uuid).
5. Prove Stripe signature, event replay, amount/currency mismatch, refunds, concurrent events, and rollback before live checkout.
6. Require actual backup and restore evidence under quinceforge/quincestone-release PR #7; currently no formal approving review.
7. Require independent exact-commit approval and explicit owner production authorization.

## Current decision
HOLD: do not apply any production migration, change production Vercel settings, merge PR #213, or enable real payments until all gates are accepted.
