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
