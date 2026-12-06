# Reference engineering: catalogue taxonomy

Scope: how Quincestone moves from the four legacy collection keys on `main` (`travel`, `drive`, `companion`, `home-outdoor`) to five customer departments (Drive, Living, Travel, Work, Tech) without breaking stored products, open pull requests or the public catalogue.

Only public documentation and open-source material were read, on 2026-12-06. Nothing was copied: no category tree, identifier, file, code or branding from any reference is used in Quincestone. Each reference contributes a principle only, and no infrastructure was added because a reference uses it.

Related: [taxonomy migration package](../../supabase/migrations_pending/taxonomy/README.md), shared module [`@quincestone/types/catalogue-taxonomy`](../../packages/types/src/catalogue-taxonomy.ts), and the reconciliation proposal in PR #172 (`docs/design-system/catalogue/taxonomy-reconciliation.md` on `owenshenry/global-design-system`), which this work implements as Option A.

## Google product taxonomy

### Source and evidence

- Google Merchant Center Help, "Google product category [google_product_category]": https://support.google.com/merchants/answer/6324436
- The downloadable category list linked from that page: https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt

### Observed architecture or workflow

The taxonomy is a tree from broad to specific categories, each with a numeric ID and a full path label. A product carries one category (the attribute is not a repeated field). Merchants may submit the ID or the full path. Google recommends the single category that matches the product's main function and the most specific category available. Google translates categories submitted from older published versions to the latest version. Store-specific grouping belongs in a separate, merchant-defined `product_type` attribute, not in the standard category.

### Transferable principle

1. A stable key and a human label are different things: the key is what systems store and the label is what people read.
2. One primary classification per product, chosen by main function.
3. Old keys stay meaningful after a taxonomy changes, through an explicit translation to the current version, rather than through silent data edits.
4. Customer navigation (merchant grouping) is separate from the standard storage classification.

### Quincestone current implementation

On `main`, `public.commerce_products.collection` is a free-text key constrained to four values (`supabase/migrations/20260907205712_commerce_platform_godmode.sql:4`). Shop and Admin print the raw key as a label (`collection.replace("-", " + ").toUpperCase()`), so storage keys and customer labels are the same thing, and Pet and Home appear as "COMPANION" and "HOME + OUTDOOR".

### Gap

Labels are derived from storage keys, so renaming a department means rewriting stored data. There is no recorded translation from legacy keys to new keys, and no separation between departments (navigation) and collections (storage).

### Proposed correction

Keep fine-grained, stable storage keys (`drive`, `home`, `pet`, `personal_care`, `travel`, `work`, `tech`); map labels and departments in one shared module; record the legacy translation (`companion` -> `pet`, `home-outdoor` -> `home`) once in TypeScript and once in SQL (`private.commerce_collection_canonical`); keep one primary collection per product.

### Implementation evidence

- `packages/types/src/catalogue-taxonomy.ts`: `collectionKeys`, `legacyCollectionAliases`, `canonicalCollection`, `collectionLabel` (IMPLEMENTED).
- `supabase/migrations_pending/taxonomy/20261207060000_catalogue_taxonomy_phase1_additive.sql`: SQL alias function (IMPLEMENTED, BLOCKED for any hosted database until owner approval).
- Shop and Admin labels now come from `collectionLabel` (`apps/shop/src/views/ShopElite.tsx`, `apps/admin/src/lib/catalogue.ts`).

### Acceptance tests

- `packages/types/src/catalogue-taxonomy.test.ts`: legacy and canonical keys label identically; unknown and department keys map to nothing; every storage key belongs to exactly one department.
- `apps/admin/src/lib/catalogue.test.ts`: Admin labels for every legacy and canonical key.
- `supabase/tests/catalogue_taxonomy_package.sql`: the SQL alias rule backfills exactly the legacy rows.

### Licensing and security constraints

Google's help pages and category list are used as public documentation only. No Google category ID, path or text is copied into Quincestone, and no Google Merchant Center feed or integration is added. The `google_product_category` attribute is not adopted.

## Shopify Standard Product Taxonomy

### Source and evidence

- Repository (MIT License): https://github.com/Shopify/product-taxonomy
- Integrations and mappings documentation: https://github.com/Shopify/product-taxonomy/blob/main/data/integrations/README.md
- Interactive explorer: https://shopify.github.io/product-taxonomy/

### Observed architecture or workflow

Source-of-truth data lives in versioned files; distribution files are generated from it and published per release, with date-based versions. Integrators are told to pin a stable release. Changes between taxonomy versions (including from a legacy Shopify taxonomy to the current one) and to other taxonomies are expressed as explicit, versioned mapping rules (`input` category to `output` categories). Categories with no target are listed explicitly as unmapped rather than guessed. Mappings are validated in CI.

### Transferable principle

1. Define the taxonomy once as data and generate every consumer view from it.
2. Express a taxonomy change as an explicit legacy-to-current mapping that is reviewed and tested, not as ad hoc rewrites spread across consumers.
3. Never guess a mapping: an unknown key stays visibly unmapped.
4. Consumers pin a known version, and a contract check keeps source and distribution consistent.

### Quincestone current implementation

On `main` the taxonomy is repeated in at least six places in Shop and Admin. Open PRs add more copies: #166 encodes the alias rule in its migration, trigger and `apps/shop/src/lib/departments.ts`; #167 repeats it in its RPC and `apps/admin/src/lib/product-draft.ts`; #155 adds a different `apps/shop/src/lib/departments.ts` with an incompatible shape.

### Gap

No single source of truth, four copies of the alias rule and the key list, no contract check between the TypeScript lists and the database constraint, and an add/add conflict between #155 and #166.

### Proposed correction

One pure shared module with an explicit public export and explicit `workspace:*` dependencies from Shop and Admin; the alias rule written once per runtime (TypeScript module, SQL function); a contract test that fails if the module and the pending constraints drift; unknown keys labelled "Unclassified" and never assigned a department.

### Implementation evidence

- `packages/types/package.json` exports `./catalogue-taxonomy`; `apps/shop/package.json` and `apps/admin/package.json` declare `"@quincestone/types": "workspace:*"`; root `pnpm-lock.yaml` updated (IMPLEMENTED).
- Contract test in `packages/types/src/catalogue-taxonomy.test.ts` reads `main`'s constraint and the phase 1 and phase 3 constraints from `supabase/migrations_pending/taxonomy/` (IMPLEMENTED).

### Acceptance tests

- Contract: phase 1 constraint keys equal canonical keys plus legacy aliases; phase 3 keys equal canonical keys; `main`'s keys are all known to the module; the SQL `case` carries every alias in the module.
- Unknown values (`unknown`, `constructor`, `__proto__`, `living`) map to no department.

### Licensing and security constraints

The repository is MIT licensed. Only the principle of versioned, explicit mappings is used; no Shopify category, attribute, identifier, file or code is copied, and no Shopify taxonomy release is consumed. The separate Shopify commerce boundary (PR #88) is unaffected.

## schema.org Product

### Source and evidence

- https://schema.org/Product
- https://schema.org/category ("A category for the item. Greater signs or slashes can be used to informally indicate a category hierarchy."; expected types include Text, URL, Thing, CategoryCode and PhysicalActivityCategory)

### Observed architecture or workflow

Structured data describes a product's category as a public label path or a reference to a category in a published scheme. It is a presentation and interchange property, independent of how the seller stores categories internally.

### Transferable principle

Public classification is a label path ("Living / Pet") derived from internal keys, never the internal key itself. Internal storage can change without changing public meaning, and vice versa.

### Quincestone current implementation

On `main` the only Product structured data emitter was `ProductJsonLd` in `apps/shop/src/views/ShopExperience.tsx`, used only by the unrouted `ShopProduct` view, and it carried no category. The routed product view (`ShopEliteProduct`) emits no structured data and printed the raw storage key as its eyebrow.

### Gap

Customers saw storage keys ("COMPANION", "HOME-OUTDOOR") instead of department and aisle labels, and no public category path exists.

### Proposed correction

Display the department and aisle label path from the shared module everywhere a category is shown (IMPLEMENTED in this change). Emitting `category` in Product structured data is DEFERRED: it belongs with a server-rendered product page and published products, neither of which exists yet. The unrouted `ShopExperience` and `ShopProduct` views, which still hard-coded legacy routes, are removed.

### Implementation evidence

- `ShopElite.tsx`: product card, product eyebrow, search and compare use `collectionLabel`.
- `ShopExperience.tsx`: unused `ShopExperience`, `ShopProduct`, `ProductJsonLd` removed; `ShopCartExperience` unchanged.

### Acceptance tests

- `apps/shop/src/shop-departments.test.tsx`: department navigation, homepage grid, empty aisle state, single-hop legacy redirects and canonical metadata.

### Licensing and security constraints

schema.org vocabulary is published under CC BY-SA 3.0; only the property semantics are referenced and nothing is copied. Structured data, when added, must expose only published catalogue fields, never supplier, cost or private evidence.
