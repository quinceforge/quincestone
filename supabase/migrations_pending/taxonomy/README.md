# Catalogue taxonomy migration package

Status: every phase in this directory is **BLOCKED until owner approval**. Nothing here has been applied to any database other than the disposable local database the replay harness creates and rolls back.

This directory is outside `supabase/migrations`, so neither the Supabase CLI nor `scripts/db/replay-migrations.sh migrations` applies it. The only executor is the SQL test [`supabase/tests/catalogue_taxonomy_package.sql`](../../tests/catalogue_taxonomy_package.sql), which includes each file with `\ir` inside `begin` ... `rollback` on top of the replayed `main` schema. Passing that test is compatibility evidence, not approval.

## Model

| Level | Keys | Where it lives |
| --- | --- | --- |
| Department (customer navigation) | `drive`, `living`, `travel`, `work`, `tech` | [`@quincestone/types/catalogue-taxonomy`](../../../packages/types/src/catalogue-taxonomy.ts). Never stored. |
| Aisle | Living: `home`, `pet`, `personal_care` | Same module. Each Living aisle is one storage key. |
| Collection (storage) | `drive`, `home`, `pet`, `personal_care`, `travel`, `work`, `tech` | `public.commerce_products.collection` check constraint |
| Legacy collection | `companion` -> `pet`, `home-outdoor` -> `home` | Accepted on `main` today; removed by phase 3 |

Phase 0 (Shop and Admin read every legacy and canonical key through the shared module, no database change) ships in the same pull request as this package. The SQL below may only run after phase 0 is DEPLOYED and VERIFIED.

## Phases

| Phase | File | Change | Refuses when | Status |
| --- | --- | --- | --- | --- |
| 1 | `20261207060000_catalogue_taxonomy_phase1_additive.sql` | Adds `private.commerce_collection_canonical(text)`; widens the constraint to legacy plus canonical keys. No row changes. | Constraint missing, or a row uses an unknown key | **BLOCKED** (owner approval) |
| 2 | `20261207061000_catalogue_taxonomy_phase2_audited_backfill.sql` | Installs `commerce_collection_normalize` (audits every legacy write as `product.collection.normalized`); remaps legacy rows with one `product.collection.remapped` event each and one `catalogue.taxonomy.backfilled` summary. Publication triggers stay enabled. | Phase 1 missing; #166's `commerce_department_normalization` trigger installed; a live legacy row would fail the launch gate | **BLOCKED** (owner approval; phase 0 DEPLOYED and VERIFIED; fresh read-only count by key; no Admin edits in flight) |
| 3 | `20261207062000_catalogue_taxonomy_phase3_narrow_constraint.sql` | Narrows the constraint to canonical keys. Legacy input still succeeds through the phase 2 trigger. | Any legacy key remains; normalization trigger missing or disabled | **BLOCKED** (owner approval after phase 2 is VERIFIED in production for an owner-defined period) |
| 4 | `20261207063000_catalogue_taxonomy_phase4_cleanup.sql` | Drops the normalization trigger and function. Keeps `commerce_collection_canonical`. | Constraint still accepts a legacy key; any `product.collection.normalized` event in the last 30 days (owner sets the final window) | **BLOCKED** (owner approval; every writer VERIFIED to send canonical keys) |

Phases 3 and 4 are each a single `do` block, so a refusal leaves no partial state.

## Releasing a phase

Each phase is a separate decision. For the approved phase only:

1. Record the named owner approval and the phase in the release evidence.
2. Move that one file, unchanged, into `supabase/migrations` in a focused PR. Its timestamp is inside the reserved range `20261207060000` to `20261207069999`; if a later migration has landed on `main` in the meantime, rename it to a timestamp after the newest tracked migration and update the `\ir` path in the test.
3. Keep the SQL test green on that PR (the remaining pending phases still run on top of the moved one).
4. Run against an isolated Quincestone environment first, then verify the target project name is exactly `quincestone` and reconcile its migration ledger before any production use ([One Quincestone Backend](../../../docs/03_ONE_QUINCESTONE_BACKEND.md)).
5. Each file header carries its rollback sketch. A rollback is its own approved migration.

## Superseded SQL in open pull requests

These files are not edited (their deployment history is unknown). This package replaces them; never apply both.

| Open PR file | Superseded by |
| --- | --- |
| #166 `supabase/migrations/20261206040000_commerce_canonical_departments.sql` (constraint, trigger, unaudited backfill, no `tech` or `personal_care`) | Phases 1 to 3 |
| #166 `supabase/tests/commerce_canonical_departments.sql` | `supabase/tests/catalogue_taxonomy_package.sql` |
| #167 `supabase/migrations/20261206041000_commerce_canonical_draft_departments.sql` (third copy of the alias rule, hard-coded key list) | Rebase onto phase 1 and validate with `private.commerce_collection_canonical` plus the constraint |

Phase 2 refuses to run if #166's trigger was ever applied by hand, so the two normalizers cannot both be installed.
