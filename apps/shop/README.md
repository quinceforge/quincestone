# Quincestone Shop

`apps/shop` is the standalone Next.js App Router application for `shop.quincestone.com`. It owns public discovery, collections, search, product detail, bag state and server-authoritative checkout initiation. Account owns identity and durable customer state; Stripe owns provider payment state.

Anonymous browsing remains available. New authentication transitions use the canonical App identity at `app.quincestone.com` with an allowlisted relative `next` continuation validated by App. The legacy Account application remains available only as a compatibility/rollback boundary until runtime certification closes. Browser price, inventory, publication, totals and payment state are never authoritative.

## Vercel handoff

| Setting | Value |
|---|---|
| Project | `Quincestone Shop` |
| Root | `apps/shop` |
| Framework | Next.js |
| Install | `cd ../.. && pnpm install --frozen-lockfile` |
| Build | `cd ../.. && pnpm --filter @quincestone/shop build` |
| Output | `.next` |
| Domain | `shop.quincestone.com` |

Variable names are in `.env.example`. Do not detach the current domain until the standalone preview and environment contract are verified.

New private product media is delivered through `/api/catalog-media/[id]`: the anonymous catalog policy must allow the media record before the server downloads the exact validated private object. Responses are non-cacheable; legacy public media URLs are unchanged. Configure and verify the canonical Supabase project, the publishable key and server-only service key before runtime acceptance. No private storage object is directly public.

Shop uses the five canonical department routes `/drive`, `/home`, `/pet`, `/travel`, and `/work`. Verify legacy redirects, browse and search across both legacy and canonical catalogue keys before rolling out the database migration. The database backfill preserves the publication gates. Check the target ledger and existing published HOME and PET products before applying it.

## QS-SHOP-002 — consumer commerce experience

The storefront uses the approved Quincestone brand tokens (absolute black, architectural/pure white, graphite, titanium and platinum) with an original editorial art direction and direct department-first navigation. It does not reproduce another retailer's interface, copy or photography.

### Public benchmark research (20 December 2026)

| Reference | Transferable principle | Quincestone application |
|---|---|---|
| [Apple Store](https://www.apple.com/store) | Clear category entry and concise shopping/support paths | Direct departments, visible primary action, help and account continuity |
| [Bellroy Shop All](https://bellroy.com/all-collections) and [Travel Collection](https://bellroy.com/collection/travel) | Activity-led merchandising and relevant context | Five dedicated departments with distinct editorial photography |
| [Peak Design product page](https://www.peakdesign.com/products/everyday-backpack) | Demonstrate product utility; expose variants, specs, included items and usage | Product record, real variant selection, gallery, specification and FAQ sections when data exists |
| [Away carry-on comparison](https://www.awaytravel.com/pages/compare-carry-ons) | Compare decision attributes directly | Up to four published products; explicitly missing specs; currency-labeled prices |
| [Baymard product list/filter research](https://baymard.com/research/ecommerce-product-lists) and [mobile category navigation](https://baymard.com/research-articles/main-navigation-product-categories) | Direct mobile category entry, searchable product lists, predictable filtering | Mobile top-level department routes, text filter, collection order, name and currency-aware price sort |

### Data and runtime boundaries

- Original generated editorial WebP assets are illustrations only; they are not offers, verified product media, supplier evidence or inventory. Product media, price, variant, specifications and availability originate exclusively from the canonical public `commerce_catalog` relation.
- No fake listings, discount claims, ratings, fulfillment promises or fabricated comparison attributes.
- The bag remains local browser state; quantities are bounded by checkout rules. Mixed currencies and stale/missing items block checkout until corrected. Displayed totals are estimates, not payment proof. The existing server checkout, publication and canonical Account authority remain unchanged.
- Protected preview only: no public production promotion, hosted database writes, or actual payment in this milestone.
- Verify with the existing width-certification workflow (eight viewport widths; all 21 Shop route states added inside the existing Shop gate), isolated Vitest fixtures for populated and empty/error states, and an independent read-only review. CI fixtures are not catalog records.

### QS-SHOP-002.1 — navigation and palette refinement

- Public references: Apple Store shopping entry and [Shopping Help](https://www.apple.com/shop/help), Apple [interface icon guidance](https://developer.apple.com/design/human-interface-guidelines/icons), and observed Apple mobile navigation / directory-footer patterns. Borrowed only general functional principles: recognizable utility symbols, generous touch targets, compact department drawer, help-first footer and mobile disclosure.
- Quincestone uses original monochrome glyphs and its own wordmark, not Apple artwork or an Apple interface replica. Search, account, bag and menu remain distinct controls; bag count comes only from the bounded browser cart. Account and support links retain their canonical destinations.
- Shop surfaces now derive from the approved architectural/pure white, platinum, titanium and graphite tokens. Graphite carries controls; platinum mixes establish subtle depth, white is reserved for product and transaction surfaces, and black is limited to emphasis. No new global tokens or palette changes.
- Footer presents the same verified destinations in four compact directory groups, with disclosures on mobile and clear shopping-help/contact actions. No unimplemented chat or fulfillment promise.

### QS-SHOP-003 — populated commerce journey

The catalogue reader is shared by the active discovery, product and bag
surfaces. It reads only the existing published `commerce_catalog` view using
the publishable key, stable ordered pages (250 rows, bounded to 10,000),
and fails closed on incomplete/error responses. No supplier or privileged
table is read. Catalogue records are grouped by product with distinct
variants and media. The listing searches product text, department and
published SKU/options, presents variant price ranges by currency, and
sorts prices only within one currency. Results reveal in batches of 12.

A multi-variant product requires an explicit option choice. Only positive,
safe integral published amounts can be added to the browser bag, and a
quantity addition preserves the 20-unit/50-line bound without partial
writes. Unavailable media presents its actual unavailable state. Product
detail uses the approved fields and does not manufacture missing facts.
The guest bag uses the same catalogue and minor-unit presentation; price,
availability, payment and order ownership remain server-authoritative.
No signed-in ownership, live checkout, product admission or hosted data
migration is claimed by this change.

Controlled-width certification intercepts a synthetic catalogue and a
rejected checkout response in the isolated CI browser at every measured
width. The fixture proves discovery, currency filtering, variant and
quantity selection, live bag count, exact estimate, removal and retry
idempotency without creating an actual order/Stripe session. Actual
merchant inventory, provider test-mode verification and authenticated
order linkage remain separate governed release gates.
