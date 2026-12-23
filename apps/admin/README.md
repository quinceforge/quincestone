# Quincestone Admin

`apps/admin` is the internal control plane through which Quincestone operates Quincestone: platform health, assessment review, product/commerce/deal governance, Human Review, evidence, publication, provider and security controls, analytics and support operations.

No customer access is implied. Platform-operator authority must be independently established server-side and must never be inferred from individual authentication or ordinary workspace membership.

Admin uses audited server-side commands against the shared `quincestone` Supabase backend. It owns internal control, not a separate operator database; platform authority remains independently verified and product mutations remain governed and traceable.

Copy the variable names from [`.env.example`](.env.example) into your local Admin environment. Use the approved development project's URL and keys. The service-role key is server-only. Run `pnpm --filter @quincestone/admin dev` to start Admin and `pnpm --filter @quincestone/admin check` for its quality gate.

The current shell is fail-closed where verified operator authority is unavailable. See [Admin control plane](../../docs/18_ADMIN_CONTROL_PLANE.md), [One Quincestone Backend](../../docs/03_ONE_QUINCESTONE_BACKEND.md), and the [canonical architecture](../../docs/00_COMPANY_ARCHITECTURE.md).

### Governed product publishing

Use **Commerce → Create private draft**, then **Manage product** to edit the description, add or update SKUs, and enter positive integer minor-unit prices. **Preview private draft** uses the same platform-operator boundary as the authoring pages. Draft records and newly staged images are private, including when a variant has been marked active for a future release.

Attach verified supplier evidence to each active SKU. Administrators review actual imagery, pricing, economics, quality and the other recorded QA gates before approving final readiness. **Publish approved product** invokes `commerce_publish_reviewed_product`, which checks the form version and delegates to `commerce_publish_product(uuid)`. The database commits the publication and actor-bound audit together. A retry after a successful commit returns success without recording a second publication event.

The existing `commerce-product-media` bucket retains its public URLs. New drafts stage images in `commerce-product-media-private` and deliver approved media through Shop's catalogue-gated image route. Both bucket configurations allow 10 MB per file. Admin accepts up to 12 JPEG, PNG, WebP or AVIF files per batch, each up to 8 MB. Verify the approved host's request limit before sending large batches.

`commerce_product_economic_summary` is defined in the pending Commerce OS package. The draft workflow uses the tracked QA economics approval. If the pending package is active in a target database, its additional publication trigger still requires approved economics, fulfillment, inventory, human approval and product evidence. Confirm its deployment ledger before release and exercise those gates in the same development environment.

Run `pnpm check` and the SQL fixtures in `supabase/tests` against a disposable database. Verify creation, editing, private preview, blocked publication, publication and retry as explicit actor roles. In Shop, verify the published record and media across the product page, department and search. Source candidates are tracked in PRs #159, #163–#165, #168 and #169.
