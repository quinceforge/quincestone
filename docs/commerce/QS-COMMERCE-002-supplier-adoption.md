# QS-COMMERCE-002 — CJ recovery and Alibaba sourcing decision

Status: SOURCE RECONCILIATION / HOLD. No provider API calls, production credentials, supplier orders, merges or deployments.

## Source inventory
- CJ candidate PR #207: codex/qs-commerce-001-cj-sourcing at cc7d3b4a50ea8701a316bb548358a4d99c6b3c0b.
- Admin/Shop recovery PR #213: audit/qs-oss-004-admin-shop-reconciliation at 24fecbd7cbd5bbdea77177bb5a5979b2ecc7c830 at inspection.
- Branch comparison: diverged, CJ 215 commits ahead and 68 behind recovery branch. Do not merge wholesale or reintroduce retired apps/old auth, commerce or design systems.
- CJ source includes apps/admin/src/app/commerce/sourcing/actions.ts, apps/admin/src/lib/cj-pricing.ts and docs/commerce/QS-COMMERCE-001.md.
- Existing CJ candidate is explicitly Dev-only, requires getCJDevClient, and prohibits live supplier orders. It cannot be enabled unchanged in production.
- Current recovery branch is separately addressing canonical Stripe reconciliation, Admin draft and publishing, five-department taxonomy, and migration assurance.

## Proposed bounded reuse
1. Extract the pure integer-minor-unit CJ pricing function and deterministic tests first, retaining conservative rounding and explicit fee/margin assumptions.
2. Review CJ client HTTP authorization, quota, redirect, timeout, warehouse-stock semantics, variant identity and freight quote expiry before any integration.
3. Rebuild supplier sourcing as provider-agnostic read-only discovery -> evidence -> operator review -> private draft. No automatic publication.
4. Alibaba.com is a distinct wholesale/manufacturer RFQ channel, not a dropshipping API substitute. Start with documented supplier evidence, quotations, landed-cost comparison, negotiation milestones and manual human approval. Do not scrape behind access controls or assume API entitlement.
5. Keep Supabase as canonical product/order/payment authority; suppliers own their upstream systems only. No credentials in client bundles.
6. Require full source tests, live provider sandbox contract checks, supplier authorization, independent acceptance, and explicit owner production release authorization before activation.

## Outcome
Do not import #207 wholesale. First certify portable pricing logic and compare its interfaces to #213; then prepare isolated supplier adapter integration after payment and publication authority gates pass.
