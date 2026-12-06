# Shop architecture: five departments

Status: **PLANNED**. Owner decision open. Board: [09-shop-architecture](boards/09-shop-architecture.png). Compositions: [Shop](compositions/shop-desktop.png).

The requested customer departments are **Drive, Living, Travel, Work and Tech**. This proposal presents them as a mapping in the Shop over the existing catalogue. It does not change the database.

## Mapping

The current constraint on `main` is `collection in ('travel','drive','companion','home-outdoor')` (`supabase/migrations/20260907205712_commerce_platform_godmode.sql`).

| Department | Collection on `main` | If open PR #166 merges | Aisles (presentation) | Status on `main` | Behaviour |
| --- | --- | --- | --- | --- | --- |
| Drive | `drive` | `drive` | In-car displays, Diagnostics, Organisation | IMPLEMENTED collection | Live when products publish |
| Living | `home-outdoor` + `companion` | `home` + `pet` | Home and outdoor, Pet | IMPLEMENTED collections | Personal Care aisle DEFERRED: no collection |
| Travel | `travel` | `travel` | Carry, Comfort, Power | IMPLEMENTED collection | Live when products publish |
| Work | none | `work` | Desk, Carry | PLANNED | Shown as "Soon", not linked |
| Tech | none | none | Power, Audio | PLANNED | Shown as "Soon", not linked; needs a taxonomy decision |

Aisle names are presentation proposals, not catalogue fields.

## Conflict with open PR #166

PR #166 ("feat(shop): reconcile five canonical departments and catalogue keys", open) proposes migration `20261206040000_commerce_canonical_departments.sql` with `collection in ('drive','home','pet','travel','work')` and customer departments Drive, Home, Pet, Travel, Work. PR #167 enables those five in Admin. That set differs from the requested one: it has Home and Pet where this request has Living, and no Tech.

**Owner decision required:** which five departments customers see. The [taxonomy proposal](catalogue/taxonomy-reconciliation.md) recommends Option A: keep fine-grained storage keys `drive, home, pet, travel, work, tech`, show Drive, Living, Travel, Work and Tech, with Home and Pet as aisles of Living. Phase 0 is a display-only mapping with no database change; phases 1 to 4 are BLOCKED until the owner signs their gates. It also records the conflicts between #145, #155, #166 and #167. The presentation mapping above works over either taxonomy, so the design does not block the decision. If Tech is wanted, it needs a catalogue key and the Admin department to match; that is a separate migration, not part of this proposal.

## Rules

- **Publication decides visibility.** The public catalogue policy shows a product only when `lifecycle_status = 'active'`, `merchandising_status = 'published'` and `publication_state = 'published'` (`supabase/migrations/20260907205745_commerce_security_hardening.sql`). No seeded product meets that today, so every tile in the compositions is a placeholder.
- **No empty departments.** A department with no published products is shown as "Soon" and not linked. `DepartmentNav` renders the visible badge and a hidden "(not yet available)" for assistive technology.
- **Nothing invented.** Ratings, stock, delivery promises and badges render only from verified server fields. Price comes from the server in minor units; a product without an approved price shows "Price on publication".
- **Account owns the relationship.** Sign-in, saved items and orders hand off to Account through allowlisted return destinations.

## From sample to shelf

The Shop home tells customers what a listing means using the real launch rule, not marketing copy. `private.commerce_product_launch_ready`, as last defined in `supabase/migrations/20260907235910_strengthen_product_launch_media_content_gates.sql`, has 16 conditions. The composition groups them into 14 customer-facing checks in five chapters:

| Chapter | Checks |
| --- | --- |
| Sourced | Sourcing verified; exact SKU verified |
| Sampled and tested | Sample approved; quality, function and packaging passed |
| Terms approved | Economics, price, shipping terms, returns and warranty approved; an active variant with a fixed price |
| Shown truthfully | Media verified with rights and permission to publish; content approved with a headline and description |
| Decided | Final decision: ready |

The earlier definition in `20260907210016` also required supplier approval; the latest definition dropped it, so the composition does not claim it. If the function changes, the copy changes with it. In an app, the section renders from the function's own evidence for the product, so it can never say more than the database enforces.
