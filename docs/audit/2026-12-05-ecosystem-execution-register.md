# Quincestone ecosystem audit and execution register — 2026-12-05

Status: **IN PROGRESS / BLOCKED** for provider-dependent verification. This dated record does not replace canonical architecture, security or release policy. It documents evidence and task disposition only. Do not use task statuses as claims that product capabilities are deployed or verified.

## Baseline and coverage

- Repository: [quinceforge/quincestone](https://github.com/quinceforge/quincestone), public, default branch main. Authenticated GitHub organization inventory returned one accessible repository; pull, push and triage were granted, administration and maintenance were not granted by that listing.
- Audited remote source: `c37f024be78cf051e09844a73e871392b06a623b` (PR #151 merge). PR #150 is incorporated by merge `42626e5`. Source cloned and main ref checked twice. 508 tracked paths, 337 application paths, 56 documentation paths, 19 packages paths, 79 Supabase paths, 137 remote refs including origin/HEAD. 62 active and 4 pending SQL migrations. Four CI workflows (quality, controlled-width, Next.js, open-code-review).
- Six applications in one pnpm/Turbo monorepo; four shared packages: config, intelligence, types, ui. Root lockfile is authoritative. Corporate uses Vite 5 / React 18; other surfaces use Next 16 / React 19. Local install using pinned pnpm 10.15.0, frozen lockfile, ignore-scripts succeeded; no production credentials used.
- Recursive tracked inventory, manifests, app routes, key payment/auth/authorization files, relevant migration definitions, current PRs and release/security docs were inspected. This is **not** line-by-line inspection of all 508 paths or independent certification of all 62 migrations. Assets, generated outputs and dependencies were excluded from manual review; full file/line coverage, dependency/security scans, responsive browser acceptance, external integration journeys, migration ledger/RLS behavior and runtime deployment identity remain open.
- Evidence anchors: root AGENTS.md, package.json, pnpm-lock.yaml, pnpm-workspace.yaml, turbo.json, .github/workflows/quality.yml, docs/00_COMPANY_ARCHITECTURE.md, docs/09_DEPLOYMENT_AND_ENVIRONMENTS.md, docs/08_SECURITY.md, docs/12_RELEASE_PROCESS.md. Source and runtime evidence must be dated and separate.

## Deployment and provider reconciliation

The dated 2026-11-22 provider snapshot in docs/09 records six Vercel projects, latest READY production source `6e1f9615f747788c318e7d5d098e374e4d9dbce5` and preview `044ffba186cc4b347d1a1941cacd6d1834be2316`. These are historical only. Current connected Vercel team is Neptliumtech; searches for Quincestone in the team and personal scope returned zero projects. Current deployment SHA, preview URL, DNS ownership, TLS details, runtime errors and source connections are not verified. Never change the Neptlium team.

Read-only HTTPS root requests returned the following statuses from the execution environment. They are reachability observations, not complete browser tests or proof of deployment; 503 can reflect infrastructure or the network intermediary.

| App / project (historical project name) | Domain | HTTP | Current production SHA |
|---|---|---:|---|
| web / webquincestone | www.quincestone.com | 200 | unverified |
| shop / quincestone-shop | shop.quincestone.com | 200 | unverified |
| app / quincestone-app | app.quincestone.com | 307 | unverified |
| account / quincestone-account | account.quincestone.com | 307 | unverified |
| deals / quincestone-deals | quincestonedeals.app | 200 | unverified |
| admin / quincestone-admin | admin.quincestone.com | 200 | unverified |

Deals singular and www singular each returned 503 from this environment. DNS resolution could not be independently established. Plural domain is the observed reachable candidate, not authorized canonical change; confirm provider ownership and redirect policy first. No domain change.

Supabase list returned only Neptlium and Neptlium Dev. Stripe list returned only a Neptlium live account. Resend domain list returned only a Neptlium verified domain. No Quincestone account/project identified for these services; do not query customer or financial records, apply migrations, send mail or change the unrelated environments. Shopify ownership was not verified. Other integrations (AWS, Cloudflare, Linear, Figma, Canva) are not verified as Quincestone resources; no inference of their use. Current branch-protection/rulesets not verified; prior docs show historical unprotected main.

## Six-surface findings (source baseline main)

| Surface | Existing source implementation | Critical gaps and next task |
|---|---|---|
| Corporate | Vite public routes and assessment checkout/status handlers. Institutional logo source apps/web/public/quincestone-logo.svg; existing shared brand tokens. | Guest payment status exposed email/name/company/reference via session ID; PR #156 fixes data minimization. #152 redesign open, current visual preview unverified. Checkout origin and authenticated onboarding ownership require separate follow-up. |
| Shop | Next catch-all routes, catalog, product detail, search, comparison, bag, checkout/webhook. Legacy companion/home-outdoor paths. | Main webhook ignores DB errors, marks paid state in multiple operations, does not validate amount/currency, uses event ID for refund and can acknowledge partial failure. #153 and #144 must be reconciled; #145 canonical department routes; #155 honest homepage. Real catalog count unverified. Inventory reserve and customer linking unverified. |
| Account | Server getUser protected layout; customer-scoped orders query, addresses, saved, profile, notifications, support, auth callback/recovery. | Cookie adapters use default options; cross-subdomain sessions not proven. Verify order linking and role-independent identity. #140 remains open. |
| Business OS | Workspace authorization, onboarding, business profile/context, Edge integrations, command center and human review. | Forgot-password targets missing /reset-password in main; #154 repairs. Catch-all renders honest empty section, not working products/inventory/orders/teams/billing. Owner privilege guard migration needs database race test. Duplicate Account modules require consolidation plan. |
| Deals | Draft composer, portfolio, room, inbox and RPC-backed actions. Token parsing via a single sb-*-auth-token cookie; no sign-in route in tree. | Direct authenticated INSERT/UPDATE/DELETE grant on graph tables; owner/creator policy can bypass status validation/audit. Participant policy recursively references itself and deals. RPCs are SECURITY INVOKER; cannot blindly revoke DML without redesigning RPC authority. Independent-domain identity, participant permissions, transaction locking and cross-deal foreign references need integration testing before release. |
| Admin | Operator/admin server function and fail-closed access API, assessment, proposal, product/media review pages. | Calls public RPC names is_platform_admin/is_platform_operator/record_platform_audit while visible authority helpers are private; confirm complete migration history and actual DB wrappers. No dedicated sign-in route in tree. No unsafe provisioning or broad privilege grants; use auditable initial administrator process. Product authoring/publication workflow incomplete/unverified. |

Source evidence: apps/web/api/payment-status.ts; apps/shop/api/commerce-webhook.ts; apps/shop/src/app/[[...slug]]/page.tsx; apps/account/src/app/(account)/layout.tsx; apps/account/src/lib/account/orders.ts; apps/app/src/app/forgot-password/page.tsx; apps/app/src/app/(app)/[...slug]/page.tsx; apps/deals/src/lib/supabase/http.ts; supabase/migrations/20260915001453_qde_3_1_deal_graph.sql and 20260915004800_qde_3_1_negotiation_authority_runtime.sql; apps/admin/src/lib/platform-authority.ts and 20260906231015_platform_admin_authority_p18.sql. Source-level conclusions do not establish production exploitation. No active opportunity network, reputation or international commerce journey was demonstrated; full domain inventory remains incomplete.

## Execution register

Task status uses delivery register vocabulary; repository/capability labels still follow AGENTS.md. No PR was merged and no production resource was changed in this session. All preview and production URLs/SHAs unverified unless otherwise stated.

| Task | Surface | Priority | Branch / PR | Status | CI / next gate |
|---|---|---|---|---|---|
| Source authority | all | high | #150 | MERGED — deployment unverified | main contains merge |
| Runner migration | all | high | #151 | MERGED — deployment unverified | main contains merge; review branch enforcement |
| Corporate checkout privacy | web | high | fix/corporate-payment-status-privacy / #156 | TESTED — NOT MERGED | exact head fc322d322f424729ae38841938181eb8aa181b03: Quality 445 and Controlled-width 59 successful; draft; review and preview required |
| Corporate redesign | web | high | #152 / 744490b2c4fe9d093be0c5391b1600c1687df20f | TESTED — NOT MERGED | Quality 437 & Controlled-width 55 success; outdated unresolved product-status review; domain/legal owner review and actual preview needed |
| Commerce integrity | shop | critical | #153 / c309ee2c72428609ee421621c354e06d3c0362e5; #144, #142 | TESTED — NOT MERGED | Quality 440 pass; current #153 addresses old payment-status and stable-refund-ID comments in source, but distinct DB calls are not atomic; race between refund and paid/fulfillment, partial-write/retry and duplicate fulfillment contract require transactional verification; reconcile overlapping PRs, do not blindly merge |
| Owner guard and recovery | app | high | #154 / 754c9b6f510b13c9e169e02dfe0d279cee471fe0 | TESTED — NOT MERGED | Quality 441 & Controlled-width 57 success; open concurrency review, current SQL adds locking; real two-transaction DB test outstanding |
| Premium homepage | shop | high | #155 / b4174b3881bf5df598ce08d1f57b4986d63f7140 | TESTED — NOT MERGED | Quality 443 pass; no review submission found; reconcile #145 routes and #153 theme line |
| Deals access + state | deals | critical | not assigned | BLOCKED | verified non-production Quincestone DB needed for authorization/transaction tests; design RPC boundary before changing grants |
| Admin identity + role wrappers | admin | high | not assigned | BLOCKED | exact Quincestone database and auditable admin provisioning approval required |
| Shared identity | account/app/shop/deals | high | #140 and future scoped PR | NOT STARTED | architecture decision and real cross-domain test environment |
| Five departments | shop/admin/backend | high | #145 | NOT STARTED (reconciliation) | DB values, legacy data mapping, routes, publication evidence |
| Opportunity network, trust, international | all | medium | not assigned | NOT STARTED | commerce domain and identity foundations, country-specific operational/legal readiness |

### Actual verification of #156

- Node handler: 12 direct assertions against synthetic Stripe data passed; no external payment calls. Removed PII/reference/session ID from guest JSON response, no-store, validated assessment mode/reference/one expected price and quantity, removed UI customer details. Expired state sends customer back to assessment. Guest session ID is not ownership; no privileged account or onboarding operations are enabled.
- Initial root pnpm check failed due to new Vitest beforeEach returning VitestUtils; corrected the callback to return void. Corporate `corepack pnpm --filter @quincestone/web check` then exited 0 (lint, typecheck, 6 test files / 28 tests, Vite build). Full root check rerun was interrupted in evidence collection by local environment going offline; do not report it as locally passing.
- Final remote exact head `fc322d322f424729ae38841938181eb8aa181b03`: [Quality success](https://github.com/quinceforge/quincestone/actions/runs/47579484317), [Controlled-width success](https://github.com/quinceforge/quincestone/actions/runs/47579484216). PR draft, no review threads found at check time. No live payment validation. Production untouched.
- The price ID must stay aligned with checkout creation; future ownership authorization and rate limiting separate. Unauthenticated minimal payment state remains observable to a holder of the guest session identifier; no claim of full identity verification.

## Architecture and design direction

Preserve six surfaces, single authorized Quincestone Supabase, modular monolith and existing shared packages. Account owns identity and customer relationship; Business OS owns authorized workspaces; Shop handles fixed-price commerce; Deals handles negotiation; Admin governs platform, Corporate explains platform. Edge is governed runtime/marketing capability, not a seventh application. Add opportunities as deliberately owned domain capability only after lifecycle model, identity, ownership, verification, publishing, expiry and moderation contracts exist. Retain approved DRIVE/HOME/PET/TRAVEL/WORK and synchronize legacy values through reviewed migration; no invented inventory.

Official reference pages reviewed: [Apple](https://www.apple.com/) (product hierarchy, concise paired CTAs and image-led sections); [Stripe](https://stripe.com/) (platform narrative and audience/product pathways); [Link](https://link.com/) (short value proposition and staged benefit explanation). Apply original Quincestone visual system: existing logo, tokens, editorial spacing, one primary CTA plus restrained secondary action; accessible full-screen mobile nav, honest features and empty states. Corporate explains ecosystem and audiences; Shop features actual products and categories; operational tools emphasize usable data tables/forms, authority and clear error/empty/loading states. No proprietary assets or copied layouts. Validate 390/768/1440 widths, focus, overflow, contrast and real data; #152/#155 actual preview QA remains open. Design is not certified by text research.

Engineering references: [Vercel monorepos](https://vercel.com/docs/monorepos), [Stripe Checkout Session object](https://docs.stripe.com/api/checkout/sessions/object), [Stripe fulfillment](https://docs.stripe.com/checkout/fulfillment), [Supabase Data API grants change](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically). Explicit grants and RLS are separate; test both. Stripe fulfillment and refunds need durable replay-safe transaction logic, not redirect trust.

## Ordered remaining work and gates

1. Restore access to exactly Quincestone Vercel, Supabase and Stripe project/account; do not use Neptlium. Verify non-production provider IDs and environments, exact current deployment SHAs/domains, migration history, logs, branch rules and CI gates. Confirm Deals canonical domain from owner/provider.
2. Reconcile all overlapping payment PRs (#142/#144/#153). Compare complete migration and final handler contracts; establish transactional event ledger, lock/payment/order/fulfillment consistency and actual PostgreSQL race tests (replays/out-of-order/refunds/failed writes). No real charge or production migration.
3. Review #156, #154 and private Admin wrappers; Deals secure RPC transition/participant authorization design, local DB access/role tests and authenticated separate-domain flow. Verify current actual Supabase migration history before migration application.
4. Reconcile #152/#155/#145, verify responsive previews and navigation with canonical five departments; reuse existing logo/tokens. No invented or already published products.
5. Complete Admin product authoring and QA/publication to real Shop catalog; reserve inventory, link orders to Account, test publication transaction, RLS and guest/authenticated flows. Unpublished products remain private.
6. Consolidate shared package explicit dependencies, shared Account modules, identity boundaries and design tokens. Then Business OS real product/inventory/order/analytics/team workflows, Deals RFQs/quotations, opportunity network, reputation and international readiness. Avoid duplicate apps/providers.
7. Complete release gates: full source coverage, build/typecheck/lint/tests, actual tenant isolation, authenticated journeys, payment sandbox, accessibility/performance, deployment SHA, post-release monitoring and rollback. Production release separately authorized. No certification before verified evidence.

Next action: run a read-only exact-project/provider access reconnection and reconcile payment PRs on a dedicated reviewed branch. Do not merge a pending PR or apply migrations simply because CI passed. Continue independent source/test work in a functioning executor, retain this register and update status with exact evidence.

## Continuation — 2026-12-06

- PR #144 exact head `7e2c481bd7622f1bddc677c3405daab447a410ca` (`fix/stripe-webhook-transactional-rpc`), Quality 415 and Controlled-width 42 success. It already has transactional event claim, payment and order locks, fulfillment uniqueness, retryable rollback and cumulative refund watermark. Do not replace. The superficially similar `fix/phase-2-stripe-webhook-atomicity` branch is not the current PR #144 head.
- Exact SQL source gaps: optional money fields could accept missing/null checkout amount or currency; refund gross amount and currency were not tied to recorded payment; cancelled/refunded order could be reported as reconciled; original SQL test had invalid closing dollar delimiter. Created stacked draft [#158](https://github.com/quinceforge/quincestone/pull/158), base #144 branch, head `3226ade323846f1bd287f1084d28d96d76d03ccf`. Status: **TESTED — NOT MERGED** for the targeted SQL fixture; remote CI and full migration/concurrency/provider verification pending at creation. Corrected required numeric/integer and currency checks, terminal manual-review audit with no order/fulfillment mutation, forwarded review status, fixed SQL test and added negative SQL and API regression tests.
- Local embedded PostgreSQL (PGlite 0.6.1): extracted the five actual commerce table definitions from migration 20260907205712, created minimal auth.users and commerce_customers FK stubs, applied #144's candidate event-ledger and atomic reconciliation migrations only, executed the complete extended `supabase/tests/stripe_webhook_atomicity.sql` with rollback. Verified function EXECUTE grants (anon/authenticated false, service_role true); passed twice including final source. This is isolated PostgreSQL validation, not full Supabase migration order, true cross-session concurrency, actual database ledger or provider validation. No live data.
- Candidate migration files may be edited only after exact Quincestone environment ledger verifies they were not applied; if applied, create a new additive migration instead. #153's stable refund IDs, session expiry, catalog grants and remaining atomic/sandbox review still need reconciliation. No change to #144, #153, main or production. Never merge stacked PR without reviewing its parent and migrations.

- Exact #158 local Shop test command `corepack pnpm --filter @quincestone/shop test`: 4 files, 36 tests, exit 0. [Exact-head Quality run #447](https://github.com/quinceforge/quincestone/actions/runs/47588138060) completed successfully. No preview/merge/deployment verified.
- Live public Shop browser inspection: homepage displays an honest no-product release state; this confirms no product displayed on this journey, not a database count. Hero still uses legacy copy; Home and Pet link to /home-outdoor and /companion; Work points to /products, and category tiles retain COMPANION/HOME + OUTDOOR. Footer sign-in, registration, orders and saved items route to Business OS rather than Account. These are observed live UI findings; current deployed SHA remains unknown. Reconcile existing #145/#152/#155 before altering.
- After user reported reconnection on 2026-12-06, repeated read-only provider discovery: Supabase still exposes only Neptlium and Neptlium Dev; Stripe still exposes only Neptlium live account; Vercel still exposes only Neptliumtech team and no Quincestone matches in personal/team project search. Quincestone provider scope is not yet authorized/visible. The production deployment and migration ledger remain BLOCKED. No unrelated account or project changed.

## Foundation continuation — Edge, Admin and Deals (2026-12-06)

User-supplied Edge business installation and six-surface wording matches remote main README at `c37f024be78cf051e09844a73e871392b06a623b`. Preserve this model: Edge is a workspace-bound intake/Core capability, not a seventh application; public installation keys are identifiers, not authority. The singular Deals label is retained as stated architecture, but actual domain ownership and deployed routing remain independently unverified. Prior local worktrees were preserved. No provider, production DB, Edge deployment, live checkout or main changes.

| Scope | Priority | PR / exact head | Implementation state | CI / release gate |
|---|---|---|---|---|
| Admin authority RPCs | Critical | [#159](https://github.com/quinceforge/quincestone/pull/159) · `98dc71e217e8da42ab8f762106e8ec0108ae7daf` | TESTED — NOT MERGED | [Quality #450 success](https://github.com/quinceforge/quincestone/actions/runs/47601427222); correct project, existing migration ledger, PostgREST, admin provisioning and dedicated sign-in pending |
| Edge installed-channel authority | Critical | [#160](https://github.com/quinceforge/quincestone/pull/160) · `575ae63bdd6406e7abc7cccdbf30f340d6f8e5ca` | TESTED — NOT MERGED | [Quality #451 success](https://github.com/quinceforge/quincestone/actions/runs/47601488640), [Controlled-width #60 success](https://github.com/quinceforge/quincestone/actions/runs/47601488894); real gateway, tenant and concurrency tests pending |
| Deals negotiation authority | Critical | [#161](https://github.com/quinceforge/quincestone/pull/161) · `de90d350b5bc762c5d3255e62d2270f30901e19b` | TESTED — NOT MERGED | quality: completed / success ([run 452](https://github.com/quinceforge/quincestone/actions/runs/47601731867)); exact migration history, role/RLS integration, concurrent transactions, authentication and domain verification pending |

- #159 adds caller-bound public role and audit RPCs missing from the tracked schema, while retaining private role authority and no direct browser table privileges. No administrator is seeded. Synthetic SQL fixture passed against the actual authority, audit and private-schema migrations in disposable PGlite PostgreSQL with minimal auth stubs and simulated broad default grants. Tests included active admin, operator, inactive admin, ordinary and null identity, forged actor and anonymous execution; transaction rolled back. Not full Supabase or PostgREST.
- #160 adds Edge source contracts to README, AGENTS, canonical architecture, security and Edge docs; both intake functions enforce an actual 8192-byte streamed maximum and retain the same pipeline. Workspace-wide unique collision must match original channel, session, source, customer and message; conflict returns 409. Public acknowledgement is fixed, no stored internal outcome. Failed partial processing requires reconciliation rather than another trace/review. Authenticated OPTIONS returns null body. Local app suite 12 files / 60 tests, lint 0 errors (2 existing warnings), typecheck success; root `pnpm check` exit 0, 46/46 tasks (36 cached), build and static checks. Tree matched exact uploaded commit. Live DB/Edge and proxy trust, revocation races, partial-write transactional recovery remain open.
- #161 repairs recursive deal graph read authorization, denies browser DML, preserves the four existing owner/creator and assigned-decision RPC signatures as caller-authorized commands, serializes against the parent deal row and restricts cross-deal references/terminal changes. Assignment does not create an agreed deal; no public invitation, agreement or closure implementation added. Isolated PGlite SQL test passed twice against actual graph and command migrations; auth/users/workspaces stubs, pgcrypto declaration omitted for embedded engine built-in uuid, broad default grants simulated. Tested direct agreed/audit mutation rejection, owner counteroffer/currency, participant visibility, internal information restriction, assigned decision/audit, nonparticipant denial and cancelled state; rolled back. Not full Supabase, cross-session concurrency or production verification.
- Payment PR #158 remains stacked on #144; reconcile #153 and #142 after exact provider ledger verification. Do not merge any overlapping branches or apply pending migrations blindly. Next release gate: review these draft diffs and restore correct Quincestone provider access; then reconcile payment and owner protection migrations and test genuine cross-surface identity and Admin-to-Shop publication. Shopify audit is access-blocked, not a core architecture dependency.

## Customer relationship and returns authority — 2026-12-06

| Scope | Priority | PR / exact head | State | CI / next gate |
|---|---|---|---|---|
| Customer identity and return records | Critical | [#162](https://github.com/quinceforge/quincestone/pull/162) · `7ce69a488a8369b5b744b856fe1123428df4bf1c` | TESTED — NOT MERGED | [Quality #454 success](https://github.com/quinceforge/quincestone/actions/runs/47606978702); provider migration/REST integration and review required |

- Main remained `c37f024be78cf051e09844a73e871392b06a623b`. Checked changed paths for #140, #144–145, #152–161; this is a separate additive migration, Account contract and rollback SQL fixture, not a rewrite of an existing PR.
- Source evidence: original commerce return self-policy covers ALL operations using customer_id alone; self-customer update and table-level privileges include status and identity fields. Existing Account and Business OS profile consumers insert auth_user_id/email/name and update name/phone; return history only reads. Admin commerce uses a separately authorized service-role client.
- #162 constrains bootstrap to caller and provider email, confines active-profile edits to name/phone, makes return history client read-only and checks return/order/customer and return-item/order consistency, excludes internal notes and disposition, leaves trusted service-role grants unchanged. No historical rows rewritten.
- Disposable embedded PostgreSQL fixture passed twice, including final exact SQL: legitimate bootstrap/profile, forged email/ID/status, blocked profile, two identities, mismatched return/order and item links, internal notes protection, direct write rejection and a successful service-role return update, all rolled back. Exercised actual relevant authority/commerce/customer/service-grant migrations with minimal auth/JWT stubs, simulated broad default privileges and embedded UUID support; not full Supabase or REST.
- Exact pnpm 10.15.0 offline fresh install lacked cached tarball; reused installed dependencies from an identical root lockfile and ran root `pnpm check`: 46/46 successful, 41 cached. Generated local Next config changes were not committed. Exact remote Quality #454 succeeded. No preview, merge, production migration or deployment verified.
- Before migration: verify canonical quincestone Supabase and actual grants, existing suspicious identity/status or return/order links, and PostgREST query compatibility. Human review and separate production approval required. Cross-domain sessions, governed return-request command and address consistency remain separate tasks. No role, payment or domain change.

## Private catalog authoring — 2026-12-06

| Scope | Priority | PR / exact head | State | CI / release gate |
|---|---|---|---|---|
| Operator-only draft product intake | High | [#163](https://github.com/quinceforge/quincestone/pull/163) · `944560060976fad6767e46c32109d6f12681e744` | TESTED — NOT MERGED | [Quality #456](https://github.com/quinceforge/quincestone/actions/runs/47628273192) completed successfully; preview and canonical Supabase integration pending |

- Exact main baseline `c37f024be78cf051e09844a73e871392b06a623b`. Admin previously exposed read-only catalog evidence, without draft creation. Added an operator-gated form and authenticated atomic RPC for research/draft product, blocked QA, content, optional draft SKU and price, and caller-bound audit. Duplicate slug/SKU and invalid input fail with no partial writes. No invented inventory, public publication, or service-role mutation. Read-only Admin evidence grants are explicit; reconcile overlapping #153 grants and #159 caller-bound role wrappers before merge.
- Existing canonical database department keys retained: drive, home-outdoor, companion, travel. Home/Pet use existing keys; Work is disabled until taxonomy migration reconciled with #145. List/detail now distinguish database errors from empty results, show stored SKU/pricing evidence and avoid a misleading ready badge.
- Root pnpm check: 46/46 tasks successful, 41 cached; 18 new validation cases. Isolated PGlite regression fixture passed using selected actual migrations and minimal auth/JWT stubs and simulated default grants. Verified operator authorization, ordinary/inactive access denial, invalid values, duplicate rollback, audit failure rollback, blocked publication and anonymous invisibility, and restricted execute. Not full Supabase, browser, production or concurrency verification. Exact local and uploaded tree SHA `c793b93dc9e0e1eb0723974ea50895cbd8f47e71`.
- New critical source finding: supplier approval check present in migration 20260907210016_commerce_supplier_launch_gate.sql is omitted in the later replacement in 20260907235910_strengthen_product_launch_media_content_gates.sql. Reconcile full migration history and test a launch-gate repair preserving supplier, content, media, price and QA requirements before building publication. No claim of live exploit or deployed migration state.
- Next independent slices: repair launch gate, private editing and evidence/QA workflow; reconcile taxonomy; only then governed publication and real Admin-to-Shop discovery/checkout. Preserve six product surfaces and one backend. Provider access, pending foundation PRs, preview, full migration suite and production approval remain release gates. No main, live inventory, provider settings, production migration or deployment changes.

## Stripe-first strategy reconciliation — 2026-12-07

The owner approved the Stripe-first, provider-compatible strategy. It is recorded in [financial infrastructure and provider strategy](../23_FINANCIAL_INFRASTRUCTURE_AND_PROVIDER_STRATEGY.md) (strategy, contracts, adoption matrix, phase order) and the [financial provider eligibility register](../11_PROVIDER_REGISTER.md#financial-provider-eligibility-register) (evidence). This register stays the one execution register; draft #174 (`docs/audit/2026-12-06-unified-execution-register.md`) carries per-PR detail for the 45 PRs open on 2026-12-06 and should land as its extension, not a competitor.

- Baseline: remote main `6f76e846d7b7d57b588ddd0ffac2f0a87ba45d93` (merge of #157). 58 open PRs inspected by number, base, head SHA, mergeability and check rollup. No PR was merged, closed or force-pushed; no provider, hosted database or production resource was changed.
- Provider scope is unchanged since 2026-12-06: the canonical Quincestone Stripe, Supabase and Vercel resources are not visible to connected tooling. Every provider-eligibility, sandbox and deployment gate remains **BLOCKED**. The Quincestone legal entity and jurisdiction are not recorded anywhere in the repository, so Stripe direct versus Extended network (Paystack) cannot be decided.
- Reference engineering: the "REA" research in source is the `docs/reference-engineering/` format introduced on the #177, #181 and #183 branches. No separate isolated REA environment was reachable from this session; Stripe evidence for this reconciliation is public documentation retrieved 2026-12-07 and cited inline.

### Phase map and dispositions

| Phase | PRs | Disposition | Gate |
|---|---|---|---|
| 1 Reconciliation, docs | this branch, #174, #149, #143 | this branch adds strategy docs; #174 extends the register; #149 and #143 are older direction/audit docs, conflicting with main, SUPERSEDED candidates by #174 and this register | owner review |
| 2 Eligibility, regulatory map | this branch | eligibility register created; all entity rows **BLOCKED** | owner: legal entity, jurisdiction, Stripe account access |
| 3 Database CI | #173 | foundation for every SQL claim; `migrations` success | review, then land first |
| 3 Payment integrity | #177 (reconciles #142, #144, #153, #158), #184 (stacked) | #177 is the one payment implementation; #142, #144, #158 and #153's handler are SUPERSEDED by it. #177's `database` failure at `1e1ba29` was runner infrastructure (Docker port binding before any migration); failed job re-run requested. #184 at `7a40d34` replayed #177 plus the dispute migration: `migrations` success with `stripe_dispute_reconciliation.sql` and `concurrency/payment_dispute_eight_events` passing ([run 47732480778](https://github.com/quinceforge/quincestone/actions/runs/47732480778)) | Stripe webhook subscription and sandbox on canonical account BLOCKED |
| 3 Security remediation | #156, #159/#178, #160/#176, #161/#179 | #178, #176 and #179 build on #159, #160 and #161 respectively; review the successor with its predecessor's diff, decide the predecessor after. #176, #179 `quality` failing at the recorded heads | CI green, migration ledger on canonical project |
| 4 Identity, workspace authority | #181 (reconciles #140, #154, #162) | single identity PR; `quality` failing at `3047f7b` | CI green, cross-domain session test |
| 5 Billing, entitlements | none | NOT STARTED; Stripe Billing chosen over a custom subscription engine | eligibility |
| 6 Connect | none | NOT STARTED; Nigeria is outside self-serve cross-border payout regions | entity and seller-of-record decision |
| 7 QVS 4 | #171 → #172 → #183 | stacked; Set Stone stays behind `QS_BRAND=qvs4` pending brand approval and trademark clearance; #89, #91, #92, #123, #138 (older design-system and identity work, conflicting) SUPERSEDED candidates | brand approval |
| 8 Catalogue, commerce operations | #175, #163 → #164 → #165 → #167 → #168 → #169, #166 (on #145), #170 (verify only), #180, #145, #152, #155 | catalogue lifecycle chain and #180 operations; department taxonomy conflict: #175 proposes Drive, Living, Travel, Work, Tech while #145, #155 and the Admin chain use Drive, Home, Pet, Travel, Work (owner decision before either lands); #102, #105, #126, #128, #131, #132, #88, #96, #97 (older Shop, checkout and execution work, mostly conflicting) SUPERSEDED candidates pending owner closure | supplier launch-gate repair, canonical project |
| 9 Agentic, machine commerce | none | NOT STARTED; Agentic Commerce Suite documented for US, CA and listed EU countries only | entity eligibility |
| 10 Advanced finance, international | #139 (Nigeria service intake) | product scope only; no financial capability | separate approval |
| 11 Production acceptance | none | Artemis plane PLANNED | all prior gates |
| other | #65 (Edge layer), #117 (Edge assessment), #141 (analytics) | older, conflicting or failing; reconcile into Edge (#176) and Core work or close | owner decision |

Dependency order for landing: #173 → #177 → #184; #173 → #181; #173 → #178, #176, #179; #175 → catalogue chain → #180; #145 → #166 → #155; #171 → #172 → #183. Every SQL change needs #173's replay to be meaningful.

### Next unblocked engineering

1. Admin payment-review and dispute queue with a governed resolve command (reads `commerce_payment_reviews` and `commerce_disputes`; operator-only; audited). Depends on #177/#184 and #178.
2. Server-side provider capability register for checkout (entity country, currency, method) once the entity is known; fail closed until then.
3. Entitlement model for Business OS driven by verified billing events (Phase 5 design), behind the build-versus-buy record.

Blocked on the owner: legal entity and jurisdiction; access to the canonical Quincestone Stripe, Supabase and Vercel resources; brand approval for QVS 4.

## Route, module and provider register — 2026-12-07

Source: remote main `6f76e84`. "Main" means what is in source on main; it does not mean **DEPLOYED** or **VERIFIED**. Open PRs that change a row are listed; none is merged. Engineering roles are in [AGENTS](../../AGENTS.md#engineering-roles): Codex implements, [code]smith reviews and verifies, and a reviewer does not accept its own work.

### Routes

| Surface | Routes on main | State on main | Open work | Gaps found |
|---|---|---|---|---|
| Corporate `apps/web` (Vite) | `/`, `/about`, `/business`, `/commerce`, `/deal`, `/edge`, `/discover`, `/build`, `/operate`, `/scale`, `/product-discovery`, `/assessment`, `/pricing`, `/onboarding`, `/apply`, `/contact`, `/demo/experience`, `/demo/operations`, `/privacy`, `/terms`, `/cookies`, `/security`, `*` | IMPLEMENTED | #152 redesign | Assessment payment (`api/create-checkout.ts`, `api/payment-status.ts`) has no webhook and no canonical order or payment record; the paid state lives only in Stripe. `payment-status` returns customer email, name and company to anyone holding a session id (fixed by #156). No legal entity on legal pages (BLOCKED, owner input) |
| Shop `apps/shop` (Next.js) | catch-all `[[...slug]]`: `/`, `/products`, `/drive`, `/home-outdoor`, `/companion`, `/travel`, `/search`, `/bag`, `/checkout`, `/product/:slug`, `/compare`, `/new`, `/standard`, `/shipping`, `/returns`, `/support`; API `commerce-catalog`, `commerce-checkout`, `commerce-webhook` | IMPLEMENTED; production catalogue empty | #145 (`/work`), #155 (homepage), #166, #175 (departments), #177, #184, #180 | Department taxonomy conflict (#175 vs #145/#155/Admin chain). No customer order view in Shop (delegated to Account) |
| Account `apps/account` | `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/callback`, `/`, `/profile`, `/addresses`, `/orders`, `/orders/[id]`, `/orders/returns`, `/payments`, `/saved`, `/notifications`, `/security`, `/settings`, `/support` | IMPLEMENTED | #181 (identity reconciliation), #140, #154, #162 | `apps/app` carries a second copy of every Account route under `/account/*` and its own sign-in, sign-up and callback: two identity surfaces for one Auth authority. #181 must name which one is canonical and redirect the other |
| Business OS `apps/app` | `/`, `/onboarding`, `/business/[workspace]`, `/business/[workspace]/setup`, `/dashboard`, `/command-center`, `/operations`, `/workflows`, `/escalations`, `/policies`, `/knowledge`, `/integrations`, `/settings`, `/intelligence/interactions`, `/intelligence/traces`, catch-all; API `edge/*`, `human-reviews/[id]`, `interactions/run`, `onboarding/*` | IMPLEMENTED (Edge and review modules) | #181, #176, #139 | No customers, catalogue, inventory, orders, finance, suppliers, procurement, opportunities or subscriptions modules (PLANNED). Workspace routing exists only under `/business/[workspace]`; the operational routes are not workspace-scoped in the URL |
| Deals `apps/deals` | `/`, `/deals`, `/deals/[dealId]`, `/inbox`, `/new`, `/security` | IMPLEMENTED (QDE 3.1 deal graph) | #179 (on #161) | No RFQ, quotation, purchase order or invoice/payment link. #179 `quality` red: server actions throw `DealCommandError` for stale-version (40001), authority (42501) and open-decision (55000) refusals instead of returning a plain message (`apps/deals/src/app/deals/[dealId]/actions.test.ts`) |
| Admin `apps/admin` | `/`, `/assessments`, `/proposals`, `/products`, `/commerce`, `/commerce/products/[id]`, `/commerce/media`; API `platform/access`, `platform/audit` | IMPLEMENTED | #178 (on #159), #163 to #169 | No payment review, dispute, reconciliation, merchant moderation, integration health or event diagnostics queue (PLANNED). Provider event inspection should link to Stripe Workbench rather than copy payloads |

### Modules and shared capabilities

| Module | Location | State | Open work |
|---|---|---|---|
| Shared UI, config, types, intelligence | `packages/ui`, `packages/config`, `packages/types`, `packages/intelligence` | IMPLEMENTED | #171 → #172 → #183 (QVS 4 behind `QS_BRAND`) |
| Core / Edge | `supabase/functions/edge-*`, `execute-action`, `apps/app/api/edge` | IMPLEMENTED | #176 (`quality` red: TS2345 in `apps/app/src/lib/edge-intake.test.ts:60`), #160 |
| Calendar provider | `supabase/functions/*calendar*` | IMPLEMENTED; runtime NOT VERIFIED | none |
| Commerce schema and catalogue lifecycle | `supabase/migrations/*commerce*` | IMPLEMENTED | #163 → #164 → #165 → #167 → #168 → #169, #170, #175 |
| Inventory, reservations, purchasing, returns | none on main | PLANNED | #180 (`quality` red: shop Vitest reports one unhandled error) |
| Payments ledger, refunds, disputes | `apps/shop/api/commerce-webhook.ts`; older reconciliation on main | IMPLEMENTED (older model) | #177, #184 |
| Deal graph | `supabase/migrations/*qde_3_1*` | IMPLEMENTED | #161, #179 |
| Platform authority and audit | `platform_admins`, `apps/admin/api/platform` | IMPLEMENTED | #159, #178 |
| Opportunity Engine | none: the term appears only in Corporate copy and `apps/app/README.md` | PLANNED; Corporate copy must not present it as available | none |
| Billing and entitlements | none | PLANNED | none |
| Database CI (migration replay, SQL and concurrency tests) | none on main | PLANNED on main | #173 (green); every SQL PR depends on it |

### Providers

| Provider | Role | Source on main | Status | Blocker |
|---|---|---|---|---|
| Supabase `quincestone` | One backend | all apps | CONNECTED (2026-09-15); not visible to connected tooling since 2026-12-05 | Owner: restore access |
| Stripe | PaymentProvider | Corporate and Shop checkout | IMPLEMENTED in source; account not visible since 2026-12-05 | Owner: account access, legal entity |
| Paystack | Evaluated regional PaymentProvider | none | PLANNED | Legal entity |
| Vercel | Hosting | six projects | CONFIGURED (2026-11-22 snapshot) | Owner: access |
| Resend | Email | `send.quincestone.com` | CONFIGURED; delivery NOT VERIFIED | none in code |
| Shopify | Downstream projection | migrations only | DEPLOYED schema; connection NOT VERIFIED | none |
| Google Calendar | CalendarProvider | Edge Functions | DEPLOYED (2026-09-15); runtime NOT VERIFIED | none |
| Colibrì, Ever Gauzy | Replaceable providers | none | PLANNED | none |
| GitHub, Blacksmith | Source and CI | `.github/workflows` | CONNECTED; `quality`, `nextjs`, `controlled-width`, `open-code-review` on main; `database` arrives with #173 | `open-code-review` shows `startup_failure` on recent heads |

### Review independence

Since 2026-12-05 these PRs carry commits by [code]smith sessions and so cannot be accepted on [code]smith review alone: #152 to #155, #171 to #185. #156 and #158 to #170 are authored by Mfoxdavid and are eligible for independent [code]smith review.

### Acceptance review findings — 2026-12-07

Exact-head reviews of three implementation PRs by a separate [code]smith review session. All three PRs contain [code]smith-authored commits, so these reviews are input to acceptance, not acceptance. None of the PRs is accepted. Each needs fixes by the implementer and an independent re-review.

**#181 identity and workspace authority, head `3047f7b`: NOT ACCEPTED**
- P1 open redirect. `packages/types/src/auth.ts:169-171` rejects `//` before normalising, so `/..//evil.com` becomes `//evil.com`. Deals sign-in (`apps/deals/src/app/sign-in/actions.ts:11,16`) redirects to it, and `resolveReturnDestination` can return an off-allowlist URL. Account and Business OS are protected only by second checks.
- P1 admin escalation. `20261207050100_workspace_owner_protection.sql:35-40,93-121` guards only the owner role. A workspace admin can promote a member to admin, and can demote or delete other admins, which bypasses "only owners invite admins".
- P2. Invitations survive removal of the inviter (`20261207050300`). Removed members still read and delete their deals (`20261207050400` scopes only INSERT/UPDATE). Shared `.quincestone.com` cookies clash with Admin's host-only cookies (`apps/admin/src/lib/platform-authority.ts:8-17`).
- CI. `quality` fails at `apps/account/src/app/(account)/security/page.tsx:18:87`. `rendered-browser` fails because `scripts/certify-render.mjs:163-164` expects a sign-up page that now redirects to Account.

**#178 platform authority and MFA, head `3397a60`: no P1, NOT ACCEPTED**
- P2. `grant_platform_role` (`20261207042000_platform_role_governance.sql:152-153`) grants to identities with no verified TOTP factor. Anyone holding the password can then enrol a factor and reach aal2 operator authority. The bootstrap script already has the required checks.
- P3:
  - TRUNCATE on `platform_admins` bypasses the last-admin and audit triggers.
  - The last-admin guard relies on READ COMMITTED.
  - Revocation does not stop in-flight actions by the revoked admin.
  - `record_platform_audit` accepts free-form events from admins.
  - `migrations_pending/20260913070000` would undo the assessment-decision fix if promoted.

**#180 inventory, reservations and operations, head `6a2d144`: NOT ACCEPTED**
- P1 oversell after payment.
  - Nothing calls `commerce_payment_captured`: #177 does not wire it.
  - So a paid order's hold expires after 30 minutes and is resold.
  - Checkout never sets the Stripe session `expires_at` (24-hour default against a 30-minute hold).
  - Governed shipping needs `converted` holds, which nothing creates.
- P2:
  - Unauthenticated checkout can hold all tracked stock indefinitely.
  - Expiry ignores payment state.
  - Operators can still edit orders directly, bypassing the governed commands.
- Integration with #177:
  - No merge conflict, but no wiring: no capture hook, no refund release, no session-expiry release.
  - #180's fulfillment state machine ignores #177's `hold_reason`.
  - Migration filenames interleave, so landing order matters on the hosted ledger.
- The `quality` failure is not #180's. `apps/shop/vitest.config.ts` has no `test.setupFiles`, so `apps/shop/test/setup.ts` cleanup never runs. A React effect from `ShopElite.tsx:42-52` then fires after teardown (`window is not defined`). It is intermittent and affects every Shop PR; fix it on main.

**Main, `6f76e84`**
- The Corporate assessment payment writes no canonical record and has no webhook.
- `payment-status` exposes customer details to any holder of a session id. #156 fixes the disclosure.

**Correct landing order, given the above:** #173, then #177 with #180's capture, refund and expiry hooks wired into the same reconciliation transaction, then #184, then #180. Do not land #180 before #177 is wired.
