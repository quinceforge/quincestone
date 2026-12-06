# Catalogue taxonomy reconciliation (proposal)

Status: **PLANNED**. Documentation only. Owner decision open.

Nothing in this document has been applied. The owner has **not** authorized any database change, so every phase that touches the database is **BLOCKED** until the owner signs the matching gate in [section 6](#6-owner-decision-checklist). The draft SQL in [`draft-taxonomy-phase1.sql`](draft-taxonomy-phase1.sql) is marked "DRAFT, NOT A MIGRATION, DO NOT APPLY", lives outside `supabase/migrations`, aborts on its first statement and ends in `ROLLBACK`.

Related: [Shop architecture: five departments](../shop-architecture.md) (presentation proposal for Drive, Living, Travel, Work, Tech).

## Evidence base

Read on 2026-12-06 with `git show`, `git diff origin/main...origin/<branch>`, `git merge-tree` and `gh pr view/checks`. No database, preview or production system was queried.

| Ref | Branch | Head SHA | Base |
| --- | --- | --- | --- |
| `main` | `main` | `6f76e846d7b7d57b588ddd0ffac2f0a87ba45d93` | |
| #145 | `feat/shop-five-departments` | `beebe33a0d5eb162f035d1135d9f4778d062a761` | `main` (merge base `6e1f961`, 34 commits behind) |
| #166 | `feat/shop-canonical-taxonomy-2026-12-06` | `c145ea712cc6ccc042a205f9a9fc7f3a2272d105` | **stacked on #145** |
| #163 | `feat/admin-draft-product-authoring-2026-12-06` | `944560060976fad6767e46c32109d6f12681e744` | `main` (merge base `c37f024`) |
| #167 | `feat/admin-canonical-departments-2026-12-06` | `11a2ff540e2a427d5ae3f6a284c571ba9b1645be` | **stacked on #163**, not on #166 |
| #155 | `owenshenry/shop-homepage-elite` | `b4174b3881bf5df598ce08d1f57b4986d63f7140` | `main` |
| #170 | `verify/catalog-lifecycle-integration-2026-12-06` | `6c9dac8346a20a7a85675d1602b4db180ec392f9` | `main` (integration of #159, #163 to #169, #145) |

CI: the `quality` check passes on #145, #155, #163, #166, #167 and #170; #145 also has a failing `review` check. The root `check` script is `turbo run check` (`package.json:12`) and no workflow on `main` runs `supabase/tests/*.sql`, so the SQL tests added by #163, #166 and #167 are **not VERIFIED** by CI.

The draft SQL was exercised in a disposable `postgres:16-alpine` container loaded with `main`'s `20260907205712_commerce_platform_godmode.sql` and `20260907205745_commerce_security_hardening.sql` plus stubs for `auth`, `private.is_platform_operator` and Supabase roles. Results are in [section 5](#5-draft-sql). That is fixture evidence only; nothing was run against Supabase or any Quincestone environment.

---

## 1. Current state on `main`

### 1.1 Constraint

`supabase/migrations/20260907205712_commerce_platform_godmode.sql:4` creates `public.commerce_products` with an inline column check:

```sql
collection text not null check (collection in ('travel','drive','companion','home-outdoor'))
```

PostgreSQL names it `commerce_products_collection_check` (confirmed in the fixture: `CHECK ((collection = ANY (ARRAY['travel'::text, 'drive'::text, 'companion'::text, 'home-outdoor'::text])))`). Status: **IMPLEMENTED** in the migration history. Whether production matches is not VERIFIED in this work.

### 1.2 Every database reference to `collection`

| File:line (on `main`) | What it does with `collection` |
| --- | --- |
| `supabase/migrations/20260907205712_commerce_platform_godmode.sql:4` | Column and check constraint |
| `...godmode.sql:38` | `commerce_products_updated_at` BEFORE UPDATE trigger (any column), bumps `updated_at` |
| `...godmode.sql:39-43` | `private.commerce_product_launch_ready` and `commerce_product_publish_gate` BEFORE INSERT OR UPDATE trigger (any column). Does not read `collection`, but fires on any remap UPDATE |
| `...godmode.sql:46` | `commerce_catalog` view selects `p.collection` |
| `...godmode.sql:60` | `commerce_products_ops` policy (operators, all commands). No `collection` predicate |
| `...godmode.sql:78-88` | Seed rows (see 1.3) |
| `supabase/migrations/20260907205717_commerce_catalog_security.sql:2` | `commerce_catalog` redefinition, selects `p.collection` |
| `supabase/migrations/20260907205745_commerce_security_hardening.sql:2` | `commerce_catalog` redefinition, selects `p.collection` |
| `...commerce_security_hardening.sql:8, :11, :13, :15` | Public visibility: `lifecycle_status='active' and merchandising_status='published' and publication_state='published'` on the view, products, variants and media. No `collection` predicate |
| `supabase/migrations/20260907235416_vacuum_backpack_merchandising.sql:19` | `commerce_catalog` redefinition, selects `p.collection` |
| `supabase/migrations/20260907235437_seed_vacuum_backpack_internal.sql:1` | Upsert of `vacuum-compression-travel-backpack` with `collection='travel'` (`on conflict (slug) do update`) |
| `supabase/migrations/20260908000142_harden_public_media_boundary.sql:4` | Latest `commerce_catalog` definition, selects `p.collection` |
| `supabase/migrations_pending/20260913100000_quincestone_shop_commerce_os.sql:187` | Unapplied: `p.collection is not null` in `commerce_product_publication_ready` |
| `...quincestone_shop_commerce_os.sql:235-236` | Unapplied: `commerce_product_publish_gate_v2` BEFORE INSERT OR UPDATE trigger |

There is **no index, no RLS predicate, no function and no trigger on `main` that filters on a `collection` value**. Changing the allowed values therefore has no RLS impact. Changing stored values changes what `commerce_catalog` returns to anonymous Shop readers.

### 1.3 Data counts

Derived from seed SQL (verified by loading it into the fixture):

| Collection | Rows | Seed lines (`godmode.sql`) | Slugs |
| --- | ---: | --- | --- |
| `travel` | 2 | 79, 86 | `vacuum-compression-travel-backpack`, `travel-vacuum-storage-bags-rechargeable-pump` |
| `drive` | 3 | 80, 82, 84 | `cordless-premium-pressure-washer-power-cleaner`, `obd2-automotive-diagnostic-scanner`, `portable-premium-carplay-display` |
| `companion` | 2 | 81, 88 | `hard-bottom-dog-backseat-travel-platform`, `pet-grooming-vacuum-system` |
| `home-outdoor` | 3 | 83, 85, 87 | `smart-bird-feeder-camera`, `premium-electric-spin-scrubber`, `premium-neck-shoulder-massager` |
| **Total** | **10** | | All `research` / `draft` / `private`; none publicly visible |

Production counts are not derivable from the repository. Open PR #143 (`docs/21_LAUNCH_READINESS_AUDIT_2026-11-21.md`, unmerged) records a read-only snapshot of 21 production records (`drive` 8, `home-outdoor` 8, `companion` 2, `travel` 2, none published). Those rows sum to 20, not 21, so the snapshot is inconsistent and is **not VERIFIED**. Phase 2 requires a fresh read-only count.

### 1.4 Every application and documentation reference

`packages/`, `api/` and `scripts/` contain no reference to collection keys or departments on `main`.

| File:line (on `main`) | Reference |
| --- | --- |
| `apps/shop/src/app/[[...slug]]/page.tsx:9-19` | `collectionRoutes`; `:17` `companion`, `:18` `"home-outdoor"` |
| `apps/shop/src/app/[[...slug]]/page.tsx:32` | Titles: `companion: "Pet"`, `"home-outdoor": "Home"` |
| `apps/shop/src/app/[[...slug]]/page.tsx:42` | `path[0] in collectionRoutes` (the `in` operator also matches inherited keys such as `constructor`) |
| `apps/shop/src/app/sitemap.ts:3` | `/companion`, `/home-outdoor` |
| `apps/shop/src/components/ShopLayout.tsx:8` | Nav: Home `/home-outdoor`, Pet `/companion`, Work `/products` |
| `apps/shop/src/views/ShopElite.tsx:13, :59` | `collection: string` on the catalogue row and product |
| `apps/shop/src/views/ShopElite.tsx:23-28` | Four "worlds": TRAVEL, DRIVE, `:26` COMPANION `/companion`, `:27` HOME + OUTDOOR `/home-outdoor` |
| `apps/shop/src/views/ShopElite.tsx:89` | Card label `collection.replace("-", " + ").toUpperCase()` |
| `apps/shop/src/views/ShopElite.tsx:98` | "Four worlds. One standard." |
| `apps/shop/src/views/ShopElite.tsx:112` | Filter `p.collection === collection` (exact key match) |
| `apps/shop/src/views/ShopElite.tsx:117-118` | Title and eyebrow per key |
| `apps/shop/src/views/ShopElite.tsx:124` | Search over raw `p.collection` |
| `apps/shop/src/views/ShopElite.tsx:141, :148` | Product eyebrow and compare row print the raw key |
| `apps/shop/src/views/ShopExperience.tsx:11, :38, :57, :60, :64` | Same patterns. `ShopExperience` is exported but unused; `page.tsx:5` imports only `ShopCartExperience` |
| `apps/admin/src/app/commerce/page.tsx:9` | List label `collection.replace("-", " + ").toUpperCase()` |
| `apps/admin/src/app/commerce/products/[id]/page.tsx:26` | Eyebrow `collection.toUpperCase()` |
| `apps/admin/src/app/products/page.tsx:7-13` | Static portfolio labels; `:11` "COMPANION", `:12` "HOME + OUTDOOR" |
| `apps/web/src/pages/CorporateDetails.tsx:24-30` | Corporate copy: DRIVE, HOME, PET, TRAVEL, WORK (labels, no keys) |
| `docs/22_QUINCESTONE_MASTER_ARCHITECTURE_AND_CORPORATE_AUTHORITY_SPEC.md:48` | Canonical spec: "five departments: DRIVE, HOME, PET, TRAVEL and WORK" |
| `docs/audit/2026-12-05-ecosystem-execution-register.md:37, :61, :99, :137` | Legacy paths, reconciliation task, "Existing canonical database department keys retained" |

The owner's new recommendation (Drive, Living, Travel, Work, Tech) contradicts the canonical spec at `docs/22_...:48`. That spec has to change with the owner's decision (checklist D1).

---

## 2. What the open PRs change

### 2.1 #145 `feat(shop): expose five distinct department experiences` (Shop only, no SQL)

| File:line (branch) | Change |
| --- | --- |
| `apps/shop/src/app/[[...slug]]/page.tsx:19` | Adds `work: "work"` route |
| `apps/shop/src/app/[[...slug]]/page.tsx:33` | Adds title `work: "Work"`; keeps `companion: "Pet"`, `"home-outdoor": "Home"` |
| `apps/shop/src/components/ShopLayout.tsx:8` | Work nav `/products` -> `/work` |
| `apps/shop/src/views/ShopElite.tsx:23-29` | Worlds become DRIVE, HOME (`/home-outdoor`), PET (`/companion`), TRAVEL, WORK (`/work`) |
| `apps/shop/src/views/ShopElite.tsx:97, :99, :118, :126` | Hero copy, "Five departments. One standard.", Work title, Pet/Work search suggestions |

Storage keys are unchanged. `/work` can never show products because `main`'s constraint rejects `work`.

### 2.2 #166 `feat(shop): reconcile five canonical departments and catalogue keys` (Shop and SQL)

Own commit `c145ea7` on top of #145.

**Remapping rules** (old key -> new key), identical in all three places #166 encodes them:

| Old key | New key | Evidence |
| --- | --- | --- |
| `companion` | `pet` | `supabase/migrations/20261206040000_commerce_canonical_departments.sql:8` (trigger), `:17` (backfill); `apps/shop/src/lib/departments.ts:9` |
| `home-outdoor` | `home` | same lines |
| `drive`, `travel` | unchanged | `departments.ts:9` falls through; SQL `else new.collection` at `:8` |
| (new) | `work` | Constraint `:20` |

SQL (`20261206040000_commerce_canonical_departments.sql`, 20 lines):

| Line | Statement |
| --- | --- |
| 4 | `drop constraint commerce_products_collection_check` |
| 5-11 | `private.commerce_normalize_department()` rewrites `companion` -> `pet`, `home-outdoor` -> `home` on write |
| 12 | Revokes execute from `public, anon, authenticated, service_role` |
| 13-14 | Trigger `commerce_department_normalization` BEFORE INSERT OR UPDATE OF collection |
| 15-16 | Comment: publication triggers stay active; migration fails on an invalid published row |
| 17-18 | Backfill `update ... where collection in ('companion','home-outdoor')`. No audit event |
| 19-20 | New constraint `check (collection in ('drive','home','pet','travel','work'))` |

No view, RLS policy, index or function other than the trigger function is touched. Test `supabase/tests/commerce_canonical_departments.sql:3-5` asserts no legacy values and the two seed mappings; `:7-11` asserts legacy inserts normalize and `unknown` is rejected; `:13-16` asserts anon cannot see drafts.

TypeScript and routes:

| File:line (branch) | Change |
| --- | --- |
| `apps/shop/src/lib/departments.ts:1-7` | New module: departments `drive, home, pet, travel, work` with label, headline, description |
| `apps/shop/src/lib/departments.ts:8-20` | `normalizeDepartment`, `departmentLabel` ("Unclassified" fallback), `matchesDepartment` |
| `apps/shop/src/lib/departments.test.ts:4-8` | Exactly five departments; legacy normalization; `constructor` rejected |
| `apps/shop/src/app/[[...slug]]/page.tsx:17-19` | Routes `pet`, `home`, `work` replace `companion`, `home-outdoor` |
| `apps/shop/src/app/[[...slug]]/page.tsx:33-36` | Legacy canonicals `/pet`, `/home`; `Object.hasOwn` |
| `apps/shop/src/app/[[...slug]]/page.tsx:45-47` | `redirect("/pet")`, `redirect("/home")` (Next `redirect`, HTTP 307); `Object.hasOwn` fixes the `in` issue |
| `apps/shop/src/app/sitemap.ts:3` | `/pet`, `/home`, `/work` |
| `apps/shop/src/components/ShopLayout.tsx:8` | Nav Home `/home`, Pet `/pet` |
| `apps/shop/src/views/ShopElite.tsx:24` | Worlds derived from `departments` |
| `apps/shop/src/views/ShopElite.tsx:85, :108, :113-115, :121, :138, :145` | Labels, filter, title, search, eyebrow and compare use the module |
| `apps/shop/src/views/ShopElite.tsx` (`useCatalog`) | Missing Supabase client now sets `error` instead of showing an empty catalogue (keep this) |
| `apps/shop/src/views/ShopExperience.tsx:5, :61` | Same mapping in the unused component |
| `apps/shop/README.md:21-25` | Rollout notes: readers first, migration authorization separate |

### 2.3 #167 `feat(admin): enable all five canonical draft departments` (Admin and SQL)

Own commit `11a2ff5` on top of #163. #163 itself adds `commerce_create_product_draft` (`supabase/migrations/20261206033000_commerce_create_product_draft.sql:21` accepts only `'drive','home-outdoor','companion','travel'`) and the Admin draft form with legacy values (`apps/admin/src/lib/product-draft.ts` on #163: Home -> `home-outdoor`, Pet -> `companion`, no Work).

| File:line (#167 branch) | Change |
| --- | --- |
| `supabase/migrations/20261206041000_commerce_canonical_draft_departments.sql:1` | "Requires the canonical department migration 20261206040000" (that file is in #166, not in this stack) |
| `...041000...sql:12` | Third copy of the alias rule: `companion` -> `pet`, `home-outdoor` -> `home` |
| `...041000...sql:20` | Second hard-coded key list `('drive','home','pet','travel','work')` |
| `...041000...sql:37-38, :49` | Inserts and audits the canonical key |
| `apps/admin/src/lib/product-draft.ts:1-7` | Options `drive, home, pet, travel, work` |
| `apps/admin/src/lib/product-draft.ts:16-17` | Fourth copy of the alias rule (client side) |
| `apps/admin/src/app/commerce/products/new/draft-form.tsx:17` | Help text changed; Work selectable |
| `apps/admin/src/lib/product-draft.test.ts:15, :17, :21` | Legacy -> canonical, five canonical accepted, `unknown` rejected |
| `supabase/tests/commerce_canonical_draft_departments.sql` | Seven drafts including two legacy aliases; audit carries `work` |
| `supabase/tests/commerce_create_product_draft.sql` | `work` no longer expected to fail; `unknown` is |
| `apps/admin/README.md:17` | "Deploy database migrations before this UI; reconcile #166 before rollout" |

`apps/admin/src/app/commerce/products/new/actions.ts:19` maps only `23505`. Any other database error, including a `23514` check violation, becomes "Draft creation could not be confirmed".

### 2.4 Other open PRs that depend on collection keys or departments

| PR | Reference | Impact |
| --- | --- | --- |
| #163 | Legacy-only RPC list (`033000...sql:21`), legacy Admin options, test inserts `companion` draft | Keeps working under every phase below (phase 2 trigger normalizes its writes) |
| #164, #165, #168, #169 | No key references. Test fixtures insert `collection='drive'`. #164 revokes direct `insert, update, delete` on `commerce_products` from `public, anon, authenticated` (`034000...sql:91`). #165 uses `updated_at` as an optimistic version. #169 adds BEFORE trigger `commerce_private_media_publish_gate` (`043000...sql:100`) | Any remap must run as a migration or security-definer command, will fire both publish gates, and bumps `updated_at` |
| #170 | Integrates #166 and #167 SQL and code; its register labels them with a non-canonical "tested / not merged" status | Must be regenerated after #166 and #167 are rebased |
| #155 | Adds a different `apps/shop/src/lib/departments.ts` (`key/name/to/line`, Home -> `/home-outdoor`, Pet -> `/companion`, Work -> `/products`); `apps/shop/src/shop-home.test.tsx:23` asserts those hrefs | **add/add conflict** with #166 (see 2.5) |
| #152 | `apps/web/src/lib/destinations.ts`: Pet department copy | Corporate copy only |
| #143 | Production snapshot by legacy key (1.3) | Evidence only, not VERIFIED |
| #97, #102, #105, #117, #126, #128 | Old `apps/web` Shop routes and nav with `/companion`, `/home-outdoor`; #128 maps readiness `home` -> `home-outdoor` | Predate the separate `apps/shop`; would need the same mapping if revived |

### 2.5 Conflicts between #145, #166 and #167

| # | Between | Conflict | Evidence |
| --- | --- | --- | --- |
| C1 | #166 and #167 | **Ordering dependency across unrelated stacks.** #167's RPC writes `home`, `pet`, `work`, which `main`'s constraint rejects. Without #166's migration, every draft for those departments fails with `23514` and Admin shows "could not be confirmed" | `041000...sql:1, :38`; `godmode.sql:4`; `actions.ts:19` |
| C2 | #166 and #167 | **Alias rule copied four times** (#166 SQL `:8`, `:17`; #166 `departments.ts:9`; #167 SQL `:12`; #167 `product-draft.ts:17`) and **key list four times** (#166 SQL `:20`, `departments.ts:1-7`, #167 SQL `:20`, `product-draft.ts:1-7`). Adding `tech` means four coordinated edits | as listed |
| C3 | #145 and #166 | #166 is stacked on #145 and rewrites the same lines (`ShopLayout.tsx:8`, `page.tsx:17-19, :33`, `ShopElite.tsx:23-29`). #145 says "Keep Pet's existing canonical `companion` collection mapping intact"; #166 removes it. If #145 merges first, its URLs change again one PR later | PR bodies; `git diff` |
| C4 | #166 and #155 | `git merge-tree` reports `CONFLICT (add/add)` in `apps/shop/src/lib/departments.ts`, with incompatible `departments` exports (`id/label/headline/description` vs `key/name/to/line`). #155's `ShopLayout.tsx:6` imports its version | `git merge-tree --write-tree` |
| C5 | #145, #166, #167 and the owner | All three encode Drive, Home, Pet, Travel, Work as customer departments. The owner now recommends Drive, Living, Travel, Work, Tech. #166 also makes `/home` and `/pet` top-level department URLs, which would become aisle URLs | `departments.ts:1-7`; `ShopElite.tsx:23-29` (#145) |
| C6 | #166 migration and later stacks | The backfill fires every BEFORE UPDATE trigger (`commerce_product_publish_gate`, plus #169's media gate), bumps `updated_at` and so invalidates #165 edit versions, and writes **no audit event** for a consequential data change | `040000...sql:17`; `godmode.sql:38, :43`; `043000...sql:100` |
| C7 | #166 and #167 SQL tests | Not executed by CI, so not VERIFIED | workflows on `main` |

No textual conflicts: `main` merges cleanly with #145, #166 and #167, and #166 merges cleanly with #167. All of the conflicts above are semantic, apart from C4.

---

## 3. Target model

### 3.1 Three levels, two of them presentation

| Level | Where it lives | Keys | Who may change it |
| --- | --- | --- | --- |
| **Department** (customer navigation) | Presentation: one shared code mapping | `drive`, `living`, `travel`, `work`, `tech` | Code review and deploy |
| **Aisle** (optional sub-navigation) | Presentation, derived 1:1 from collection where storage exists | Living: `home`, `pet` | Code review and deploy |
| **Collection** (catalogue storage key) | `commerce_products.collection`, database check constraint | `drive`, `home`, `pet`, `travel`, `work`, `tech` (later perhaps `personal-care`) | Owner-approved migration only |

Mapping (collection -> department / aisle):

| Collection key | Legacy alias | Department | Aisle | Seeds today |
| --- | --- | --- | --- | ---: |
| `drive` | | Drive | | 3 |
| `home` | `home-outdoor` | Living | Home | 3 |
| `pet` | `companion` | Living | Pet | 2 |
| `travel` | | Travel | | 2 |
| `work` | | Work | | 0 |
| `tech` | | Tech | | 0 |
| `personal-care` (DEFERRED) | | Living | Personal care | 0 |

Invariants:

1. A department key is never stored. `living` must be rejected by the constraint (tested in the fixture).
2. A collection key never changes meaning once stored. Renames happen only through an audited remap.
3. Every product has exactly one primary collection. Cross-listing (for example a dog travel platform in both Pet and Travel) needs a many-to-many model and is **DEFERRED**.
4. The mapping is total over the constraint. A contract test fails when the database list and the code list differ.
5. Unknown keys are not invented into a department. They still appear in "All products" and are labelled "Unclassified" (keep #166's fallback).
6. Aisle names for Drive and Travel in `shop-architecture.md` ("In-car displays", "Carry") stay presentation proposals with no storage. Only Living aisles have collection keys.

### 3.2 Options

| Criterion | **A. Adopt #166 keys, add `tech`, group Living in code** | **B. `commerce_departments` reference tables** | **C. Rename keys to department keys** |
| --- | --- | --- | --- |
| Schema | Check constraint only | New `commerce_departments`, `commerce_collections` (or `commerce_department_collections`), FK from products, seed rows | Check constraint |
| Preserves Home / Pet | Yes, as aisles | Yes | **No.** `companion` and `home-outdoor` both become `living`; the split is recoverable only from audit metadata |
| Supports Tech | Add one key | Insert one row | Add one key |
| Phase 0 with no database change | Yes | Yes (code mapping first) | Yes |
| New RLS surface | None | Public `select` policies on two tables; Admin commands with audit to edit them | None |
| Shop read path | Unchanged `commerce_catalog` | Extra query, or `commerce_catalog` redefinition (a `security_invoker` view behind public RLS) | Unchanged |
| Drift risk | Code list vs constraint; mitigated by one shared module and a contract test | Lowest; data is authoritative | Same as A |
| Operator can re-group without deploy | No | Yes | No |
| Reuse of #166 / #167 | High (keys identical; only grouping and `tech` added) | Medium | Low; both PRs rewritten |
| Upgrade path | A -> B is additive later: seed tables from the code map and swap the CHECK for an FK; **no data remap**, because keys are stable | | Cannot reach a Home/Pet model without another remap |
| Reversibility | Each phase has a rollback (section 4) | Larger rollback | Lossy |

### 3.3 Recommendation: Option A, with Option B DEFERRED

Adopt Option A: keep fine-grained storage keys `drive, home, pet, travel, work, tech`, define department and aisle grouping once in a shared, pure TypeScript module, and expand the database only additively.

Reasons:

1. **It matches the owner's constraints.** Phase 0 delivers Drive, Living, Travel, Work, Tech to customers with **no database change**. The database phases stay BLOCKED until approved.
2. **Home and Pet survive** as first-class storage keys and as Living aisles. Option C destroys that distinction.
3. **Smallest authority surface.** Departments are presentation, not policy, so they need no new tables, RLS policies or Admin mutation commands. The public visibility rule stays exactly where it is (`commerce_security_hardening.sql:11`).
4. **Convergence with #166 and #167.** Their storage keys are already `home`, `pet` and `work`. Only the grouping layer and `tech` change, so both PRs can be rebased rather than rewritten.
5. **B remains open at no cost.** Stable keys mean B can be added later without touching product rows.

Revisit B (move from **DEFERRED** to **PLANNED**) when any of these become true: operators must re-group departments without a deploy; a product must appear in more than one department or aisle; a database-side consumer (search RPC, feed, server-rendered sitemap) must filter by department; department names need managed localization.

Shared module (proposed export `@quincestone/types/catalogue-taxonomy`; `packages/types` already exists, but neither `apps/shop` nor `apps/admin` depends on it yet, so both need an explicit `workspace:*` dependency and a root lockfile update):

```ts
export const collectionKeys = ["drive", "home", "pet", "travel", "work", "tech"] as const;
export type CollectionKey = (typeof collectionKeys)[number];
export type DepartmentKey = "drive" | "living" | "travel" | "work" | "tech";

const legacyAliases: Readonly<Record<string, CollectionKey>> = { companion: "pet", "home-outdoor": "home" };
const collectionDepartment: Readonly<Record<CollectionKey, DepartmentKey>> = {
  drive: "drive", home: "living", pet: "living", travel: "travel", work: "work", tech: "tech",
};

export const departments = [
  { key: "drive", label: "Drive", aisles: [] },
  { key: "living", label: "Living", aisles: [{ key: "home", label: "Home" }, { key: "pet", label: "Pet" }] },
  { key: "travel", label: "Travel", aisles: [] },
  { key: "work", label: "Work", aisles: [] },
  { key: "tech", label: "Tech", aisles: [] },
] as const;

export function canonicalCollection(value: string): CollectionKey | undefined {
  const key = Object.hasOwn(legacyAliases, value) ? legacyAliases[value] : value;
  return Object.hasOwn(collectionDepartment, key) ? (key as CollectionKey) : undefined;
}
export function departmentOf(value: string): DepartmentKey | undefined {
  const key = canonicalCollection(value);
  return key ? collectionDepartment[key] : undefined;
}
```

Headlines and descriptions stay in the Shop, because they are presentation copy. The module carries keys, labels and grouping only.

### 3.4 Classification notes for the owner (no automatic reclassification)

The remap only renames keys. It never moves a product to a different collection. These seed products are worth reviewing before publication:

| Slug | Today | After remap | Note |
| --- | --- | --- | --- |
| `premium-neck-shoulder-massager` | `home-outdoor` | `home` | Personal care rather than home; candidate for `personal-care` (D5) |
| `smart-bird-feeder-camera` | `home-outdoor` | `home` | Outdoor and camera; could be Tech |
| `portable-premium-carplay-display` | `drive` | `drive` | Could be Tech |
| `hard-bottom-dog-backseat-travel-platform` | `companion` | `pet` | Also Drive and Travel; one primary collection only (invariant 3) |
| `cordless-premium-pressure-washer-power-cleaner` | `drive` | `drive` | Also Home |

---

## 4. Phased compatibility plan

Principle: **readers before writers, additive before subtractive, data before constraint.** The running Shop never sees a key it cannot render, and older Admin builds never hit a constraint they cannot satisfy.

| Phase | Scope | Database | Status |
| --- | --- | --- | --- |
| 0 | Presentation mapping in Shop, Admin, Web | None | **PLANNED** |
| 1 | Widen constraint, add alias function | Additive | **BLOCKED** (owner approval) |
| 2 | Audited backfill and write normalization | Data | **BLOCKED** (owner approval, phase 0 VERIFIED) |
| 3 | Narrow constraint to canonical keys | Subtractive | **BLOCKED** (owner approval, phase 2 VERIFIED) |
| 4 | Cleanup | Code and trigger removal | **BLOCKED** (owner approval, evidence window) |

### Phase 0: presentation-only mapping (no database change)

- **SQL:** none.
- **Rollback:** revert the PR. No data involved.
- **RLS / policy impact:** none.
- **Shared code:** add `@quincestone/types/catalogue-taxonomy` (section 3.3) with tests, plus `workspace:*` dependencies in `apps/shop` and `apps/admin`.
- **Shop:**
  - Routes: `/drive`, `/living`, `/living/home`, `/living/pet`, `/travel`, `/work`, `/tech`. `/living` lists `home` and `pet` together; an aisle lists one collection.
  - Single-hop redirects to the final URL: `/companion` -> `/living/pet`, `/home-outdoor` -> `/living/home`, and `/pet` -> `/living/pet`, `/home` -> `/living/home` (in case a #166 build was ever DEPLOYED). Use `redirect` (307) until phase 4, then `permanentRedirect` (308).
  - Filters compare `departmentOf(p.collection)` and `canonicalCollection(p.collection)`, so **legacy and canonical stored values both render**. This is the hard prerequisite for phase 2.
  - Replace every raw-key display on `main` (section 1.4: `ShopElite.tsx:89, :117-118, :124, :141, :148`, `ShopLayout.tsx:8`, `sitemap.ts:3`, `page.tsx:9-19, :32, :42`) with module labels. Delete or migrate the unused `ShopExperience`.
  - Departments with no published products follow the existing rule in `shop-architecture.md`: shown as "Soon", not linked. Today that covers every department, because nothing is published.
- **Admin:** labels only, keys unchanged. `commerce/page.tsx:9` and `products/[id]/page.tsx:26` show "Living / Pet" style labels via `departmentOf`; `products/page.tsx:11-12` stop hard-coding "COMPANION" and "HOME + OUTDOOR". If #163 lands first, its form keeps submitting legacy values but labels them "Living / Home" and "Living / Pet".
- **Web and docs:** `apps/web/src/pages/CorporateDetails.tsx:24-30` and `docs/22_...:48` switch to Drive, Living, Travel, Work, Tech once the owner confirms (D1). That is a canonical-spec change and needs the owner's sign-off.
- **Tests:** module unit tests (every legacy and canonical key maps; `living`, `constructor`, `""`, `unknown` map to nothing; exactly five departments in order; Living aisles are `home`, `pet`); a contract test that `collectionKeys` plus legacy aliases equal the constraint list in the newest migration; Shop route tests (each legacy URL redirects in one hop with the correct canonical metadata); rendering tests with catalogue rows using **both** `companion` and `pet`; Admin label tests; `pnpm check`; a browser check of navigation at mobile and desktop widths on the preview.
- **Gate:** owner confirms D1 to D4 and D9. Phase 0 is DEPLOYED on `shop.quincestone.com` and VERIFIED against the exact preview and production SHAs before phase 2 may start.

### Phase 1: additive migration (accept old and new keys)

- **SQL:** [`draft-taxonomy-phase1.sql`](draft-taxonomy-phase1.sql) sections 1.0 to 1.3:
  ```sql
  -- preflight: constraint is main's; no row outside main's four keys
  create or replace function private.commerce_collection_canonical(value text) returns text
    language sql immutable parallel safe set search_path = '' as $$
    select case value when 'companion' then 'pet' when 'home-outdoor' then 'home' else value end $$;
  alter table public.commerce_products drop constraint commerce_products_collection_check;
  alter table public.commerce_products add constraint commerce_products_collection_check
    check (collection in ('companion','home-outdoor','drive','home','pet','travel','work','tech')) not valid;
  alter table public.commerce_products validate constraint commerce_products_collection_check;
  ```
- **Rollback:** recreate the four-key constraint and drop the function. This is only valid while no row uses `home`, `pet`, `work` or `tech` (sketch in the draft).
- **RLS / policy impact:** none. No policy or view references the values.
- **Admin:** none required; existing writers keep working. After phase 1, rebased #167 can offer Work and Tech (see 4.6).
- **Shop:** none (phase 0 already reads every key).
- **Tests:** new `supabase/tests/commerce_collection_taxonomy_phase1.sql`: all eight keys accepted; `living` and `unknown` rejected with `check_violation`; `pg_get_constraintdef` matches; function is immutable and not executable by `anon` or `authenticated`; anon still cannot see private rows. Also wire `supabase/tests` into CI, or record the exact manual run, because CI does not execute them today.
- **Gate:** owner approves D5 (include `personal-care` now?) and D10. Run in an isolated Quincestone environment first. Verify the project name is exactly `quincestone`. Reconcile the migration ledger (#163 and #170 both flag it). Use a timestamp later than every tracked migration.

### Phase 2: audited backfill and write normalization

- **SQL:** draft sections 2.0 to 2.7: lock writes (`share row exclusive`, reads continue); preflight that names any active or published legacy row failing `commerce_product_launch_ready` and aborts **without disabling triggers**; freeze the plan in a temporary table; install `commerce_collection_normalize` (security definer, audits every legacy rewrite as `product.collection.normalized` with `auth.uid()`); update rows; write one `product.collection.remapped` event per product plus one `catalogue.taxonomy.backfilled` summary; postconditions (no legacy rows, rows match plan, audit count equals plan count).
- **Rollback:** drop the trigger **first** (otherwise it re-normalizes), then restore `metadata->>'from'` for every `product.collection.remapped` event and audit the reversal (`product.collection.remap_reverted`). Sketch in the draft; tested in the fixture.
- **RLS / policy impact:** no policy changes. `commerce_catalog` starts returning `pet` / `home` instead of `companion` / `home-outdoor`, which is exactly why phase 0 must be DEPLOYED and VERIFIED first. `updated_at` changes on remapped rows, so any Admin edit form open during the window (#165 `expected_version`) gets a stale-version error and must reload.
- **Admin:** rebased #167 may switch the draft form to canonical keys once phase 2 is VERIFIED. Old #163 builds that still send `companion` keep working through the trigger.
- **Shop:** none (already compatible).
- **Tests:** `supabase/tests/commerce_collection_taxonomy_phase2.sql`: no legacy rows; the five seed slugs map as in 1.3; ids, slugs, variants and publication state unchanged; one audit row per remapped product; a legacy insert and a legacy update are normalized and audited with the caller; a direct publish attempt still raises `product launch gates are incomplete`; anon cannot see private rows; rollback script restores the legacy values.
- **Gate:** owner approves D6 and D11, with a fresh read-only production count by key and an agreed window with no Admin edits in flight.

### Phase 3: narrow the constraint

- **SQL:**
  ```sql
  -- preflight: select count(*) ... where collection in ('companion','home-outdoor') must be 0
  alter table public.commerce_products drop constraint commerce_products_collection_check;
  alter table public.commerce_products add constraint commerce_products_collection_check
    check (collection in ('drive','home','pet','travel','work','tech')) not valid;
  alter table public.commerce_products validate constraint commerce_products_collection_check;
  ```
  The phase 2 trigger stays, so legacy input still succeeds: CHECK constraints are evaluated after BEFORE triggers (verified in the fixture).
- **Rollback:** recreate the phase 1 constraint.
- **RLS / policy impact:** none.
- **Admin / Shop:** none. #167's RPC (rebased) should validate with `private.commerce_collection_canonical` and the constraint, not with its own list.
- **Tests:** legacy insert still accepted and normalized; direct `companion` without the trigger rejected (test by temporarily dropping the trigger inside a rolled-back transaction); constraint definition matches the shared module.
- **Gate:** owner approves D12 after phase 2 has been VERIFIED in production for an owner-defined period.

### Phase 4: cleanup

- **SQL:** `drop trigger commerce_collection_normalize`; `drop function private.commerce_normalize_collection()`. Keep `private.commerce_collection_canonical` only if something still calls it.
- **Precondition:** zero `product.collection.normalized` events for an owner-defined window, and every writer (Admin RPCs, seeds, integrations) VERIFIED to send canonical keys.
- **Rollback:** recreate the phase 2 trigger.
- **Shop:** remove legacy aliases from the shared module; keep the legacy URL redirects permanently, switched to 308.
- **Admin:** remove the client-side alias handling.
- **Docs:** update `docs/22_...:48`, `docs/audit/...:137`, `apps/shop/README.md`, `apps/admin/README.md` and `shop-architecture.md` to describe the final state.
- **Tests:** legacy key now rejected with `check_violation`; redirects return 308; contract test still passes.
- **Gate:** owner approves D13.

### 4.6 Rebase guidance so #166 and #167 converge

**#166 (Shop):**

1. Retarget to `main`. Fold in the parts of #145 that survive (the Work route), and propose #145 as **SUPERSEDED** (D9).
2. **Remove `supabase/migrations/20261206040000_commerce_canonical_departments.sql` and its test from this PR.** #166 becomes phase 0, mergeable without database authorization. The SQL moves to a separate database PR built from the draft (phases 1 and 2), which adds `tech`, preflight, audit events and the shared alias function.
3. Replace `apps/shop/src/lib/departments.ts` with a thin Shop layer over `@quincestone/types/catalogue-taxonomy`. Keep #166's good parts: `Object.hasOwn`, the "Unclassified" fallback, the error-on-missing-client fix, and honest empty states.
4. Routes: `/living`, `/living/home`, `/living/pet`, `/tech`; redirects as in phase 0 (single hop, 307). Update `sitemap.ts`, `ShopLayout.tsx` and the department grid (five tiles: Drive, Living, Travel, Work, Tech).
5. Tests: change `departments.test.ts:4` to expect `drive, living, travel, work, tech`; add aisle and redirect tests.
6. Agree one module shape with #155 to resolve C4 (prefer #155 consuming the shared module; its `shop-home.test.tsx:23` hrefs become `/drive`, `/living`, `/travel`, `/work`, `/tech` or "Soon" states).

**#167 (Admin):**

1. Do not depend on #166. Depend on the new database PR (phases 1 and 2), and give its migration a timestamp after that PR's migrations.
2. The draft RPC (`041000...sql`) validates with `private.commerce_collection_canonical(target_collection)` and relies on the constraint for the allowed set, instead of hard-coding the list at `:12` and `:20`. Map `23514` in `actions.ts` to "This department is not available yet".
3. `product-draft.ts:1-7` builds options from the shared module with grouped labels: Drive; Living / Home; Living / Pet; Travel; Work; Tech. The value is always the **collection key**, never `living`. Remove the client alias at `:16-17` (the database owns normalization).
4. Tests: accept `tech` once phase 1 is in place; reject `living`; keep the legacy-alias case as a database test only.
5. Keep the README rule "deploy database migrations before this UI" and point it at the new database PR.

**#163:** no change needed for compatibility (the phase 2 trigger normalizes its legacy writes). If it is still open when phase 1 is approved, its RPC list can simply be superseded by rebased #167.

**#170:** regenerate after the rebases, and use only canonical status words in its register.

Suggested order: this proposal -> rebased #166 as phase 0 (DEPLOYED, VERIFIED) -> database PR for phases 1 and 2 (after owner approval) -> rebased #167 -> phase 3 -> phase 4.

---

## 5. Draft SQL

[`draft-taxonomy-phase1.sql`](draft-taxonomy-phase1.sql) covers phases 1 and 2 only, with rollback sketches in comments. It is **not** a migration and is not under `supabase/migrations`.

Fixture results (disposable `postgres:16-alpine`, `main` schema and seeds, not Supabase):

| Check | Result |
| --- | --- |
| File as written | Aborts at the guard; all later statements ignored; nothing persists |
| Guard removed, file unchanged (ends in `ROLLBACK`) | Runs; data unchanged afterwards (`companion` 2, `drive` 3, `home-outdoor` 3, `travel` 2) |
| Guard removed, `COMMIT` in a scratch copy | `drive` 3, `home` 3, `pet` 2, `travel` 2; 5 `product.collection.remapped` events and 1 `catalogue.taxonomy.backfilled` |
| Legacy insert by an operator | Normalized to `pet` / `home`; 2 `product.collection.normalized` events with the operator as actor |
| `living` insert | Rejected (`check_violation`) |
| `tech`, `work` insert | Accepted |
| Publishing an unready product | Still rejected: "product launch gates are incomplete" |
| Anon reading `commerce_catalog` | No private rows |
| Phase 3 narrowing, then legacy insert | Accepted and normalized |
| Phase 2 rollback sketch | Restores `companion` 2 and `home-outdoor` 3 and writes 5 reversal events |

---

## 6. Owner decision checklist

Each item needs an explicit owner answer before the dependent work moves from PLANNED. Nothing here authorizes a database change by being written down.

**Taxonomy**

- [ ] **D1** Customer departments are Drive, Living, Travel, Work, Tech, in that order. This replaces DRIVE, HOME, PET, TRAVEL, WORK in `docs/22_...:48` and `apps/web/src/pages/CorporateDetails.tsx:24-30`.
- [ ] **D2** Living aisles are Home and Pet, with the labels "Home" and "Pet" (or "Home and outdoor").
- [ ] **D3** URL scheme `/living`, `/living/home`, `/living/pet`, `/tech`, with single-hop redirects from `/companion`, `/home-outdoor`, `/home`, `/pet`.
- [ ] **D4** Option A (code mapping), with Option B DEFERRED and the revisit triggers in 3.3. Or choose B now.
- [ ] **D5** Add `personal-care` in phase 1 now, or keep it DEFERRED. Decide whether `premium-neck-shoulder-massager` moves there.
- [ ] **D6** Run phase 2 (rename legacy keys), or stop after phase 1 and keep `companion` / `home-outdoor` permanently as storage aliases. Both work with phase 0; phase 2 removes naming debt.
- [ ] **D7** Per-product classification review (3.4). No product changes collection without an explicit decision.
- [ ] **D8** Shared module location `@quincestone/types/catalogue-taxonomy` and the new workspace dependencies in Shop and Admin.

**Pull requests**

- [ ] **D9** #145 proposed SUPERSEDED by rebased #166. #166 drops its SQL and becomes phase 0. #155 aligns on the shared module. #167 rebases onto the database PR. #170 is regenerated.

**Database gates (each separately)**

- [ ] **D10** Phase 1 approved. Named approver. Isolated Quincestone environment run first with evidence. Target project verified as exactly `quincestone`. Migration ledger reconciled. Timestamp chosen.
- [ ] **D11** Phase 2 approved. Phase 0 DEPLOYED and VERIFIED on `shop.quincestone.com` at a recorded SHA. Fresh read-only count by key. Window with no Admin edits in flight. No active or published legacy row fails the launch gate.
- [ ] **D12** Phase 3 approved after an owner-defined period with phase 2 VERIFIED in production.
- [ ] **D13** Phase 4 approved after an owner-defined window with zero `product.collection.normalized` events. Redirects switch to 308.

**Verification**

- [ ] **D14** `supabase/tests` either run in CI or recorded as a manual run with exact commands and output for every database phase, following the [release process](../../12_RELEASE_PROCESS.md).
