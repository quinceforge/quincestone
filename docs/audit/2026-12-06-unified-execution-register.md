# Quincestone unified execution register (2026-12-06)

This register is the single place that maps every open pull request, security finding and acceptance requirement to one workstream and one release position. It extends [the 2026-12-05 register](2026-12-05-ecosystem-execution-register.md) and does not replace canonical architecture, security or release policy.

Status words follow [the canonical architecture](../00_COMPANY_ARCHITECTURE.md). In this document, **IMPLEMENTED** means code exists on a named branch, **VERIFIED** means a named test passed on a named SHA with a linked run, and nothing here is **DEPLOYED** or **CONNECTED** unless stated with provider evidence. No pull request was merged, closed or deployed, and no hosted database, DNS record or provider setting was changed while preparing this register.

## Baseline

| Item | Value |
| --- | --- |
| `main` | `6f76e846d7b7d57b588ddd0ffac2f0a87ba45d93` |
| Migrations on `main` | 62 in `supabase/migrations`, 4 in `supabase/migrations_pending` |
| CI workflows on `main` | `quality` (`pnpm check`), `controlled-width`, `nextjs`, `open-code-review`. None replays migrations or runs `supabase/tests`. |
| Open pull requests | 45 (#65 to #173), 25 by owenshenry, 14 by Mfoxdavid, plus this session's #171, #172, #173 |
| Provider access | Quincestone Supabase, Stripe and Vercel projects are not visible to this work (see the 2026-12-05 register). Production SHAs, migration ledger and grants on the canonical project are BLOCKED. |

## Verified on `main` by the new database gate

[#173](https://github.com/quinceforge/quincestone/pull/173) adds `.github/workflows/database.yml`. It replays the full history into a disposable local Supabase Postgres 17.12 and runs SQL and concurrency tests. Exact-head run on `c0c9ef1`: [database](https://github.com/quinceforge/quincestone/actions/runs/47715848588) success, [quality](https://github.com/quinceforge/quincestone/actions/runs/47715848447) success.

| Finding | Evidence | Status |
| --- | --- | --- |
| The migration history does not replay from zero. Three migrations reference `public.rls_auto_enable()`, which no migration creates. Hosted Supabase installs it with automatic RLS. | Replay stopped at `20260812170553` until a CI-only bootstrap recreated the function and event trigger. With it, all 62 migrations apply. | VERIFIED (local and CI). Canonical function body BLOCKED on provider access. |
| Under Supabase's classic default ACL, `anon` or `authenticated` hold TRUNCATE on 22 public tables, including `platform_admins`, `deals`, `deal_events`, `human_reviews` and `policies`. TRUNCATE bypasses RLS. | A rolled-back probe as `anon` truncated `policies` and `deal_events`, and as `authenticated` truncated `platform_admins`. PostgREST and pg_graphql never issue TRUNCATE, so this is defence in depth. | IMPLEMENTED fix (`20261206150000`), VERIFIED by `api_role_privileges.sql` in CI. Canonical project grants BLOCKED. |
| Every public table has RLS, and every SECURITY DEFINER function in `public` and `private` pins `search_path`. | `api_role_privileges.sql` | VERIFIED (CI, `c0c9ef1`) |
| `private.edge_intake_rate_limits` has no RLS. It lives in the non-exposed `private` schema, and `anon` has no usage on `private`. | Catalogue query | Assigned to W2 |

## Workstreams

Each workstream builds on the open PRs it lists by merging them into its own branch, so original history and authorship are preserved and no existing branch is overwritten. Each one adds new migrations only, in its own timestamp range, and supersedes rather than edits unmerged migration files, whose deployment history is unknown.

| ID | Scope | Branch | Builds on | Migration range | Status |
| --- | --- | --- | --- | --- | --- |
| W0 | Migration replay, SQL and concurrency tests in CI; API role least privilege | `owenshenry/db-migration-ci` | `main` | `20261206150000` | IMPLEMENTED, VERIFIED in CI ([#173](https://github.com/quinceforge/quincestone/pull/173)) |
| W1 | One payment architecture: event ledger, atomic payment and refund reconciliation, stable refund ids, mismatch review, fulfillment after refund, concurrency | `owenshenry/payment-reconciliation` | #144, #158, valid parts of #153 and #142 | `20261207010000` to `...019999` | PLANNED, in progress |
| W2 | Edge installation authority, recoverable idempotent processing, installation-wide rate limits, trusted gateway | `owenshenry/edge-authority-recovery` | #160 | `20261207020000` to `...029999` | PLANNED, in progress |
| W3 | Deals counteroffer and approval integrity, confidential drafts, participant isolation | `owenshenry/deals-negotiation-integrity` | #161 | `20261207030000` to `...039999` | PLANNED, in progress |
| W4 | Admin privilege protection, transactional operator audit, aal2 for privileged RPCs, administrator bootstrap | `owenshenry/admin-authority-audit` | #159 | `20261207040000` to `...049999` | PLANNED, in progress |
| W5 | Shared auth contracts, verification and recovery, sessions, MFA helper, workspace selection, invitations, owner protection, tenant isolation | `owenshenry/identity-workspace-authority` | #162, #154, #140 | `20261207050000` to `...059999` | PLANNED, in progress |
| W6 | Department taxonomy: phase 0 display mapping; phases 1 to 4 as a separately approved migration package | `owenshenry/catalogue-taxonomy-package` | #172 proposal; supersedes parts of #145, #166, #167 | `20261207060000` to `...069999` | PLANNED, in progress |
| W7 | Governed operations: inventory reservations, stock ledger, suppliers, purchase orders, fulfillment, returns, exceptions; launch-gate supplier check repair | `owenshenry/commerce-operations` | #163, #164, #165, #168, #169 | `20261207070000` to `...079999` | PLANNED, in progress |
| W8 | QVS 4 integration candidate: shared packages consumed by all six apps behind a build flag, cross-engine Playwright, visual regression, real favicon tab captures | `owenshenry/qvs4-integration-candidate` | #172, which stacks on #171 | none | PLANNED, in progress |

Each workstream records its references in `docs/reference-engineering/<topic>.md` under nine headings: source, observed workflow, transferable principle, current implementation, gap, correction, implementation evidence, acceptance tests, licensing and security constraints.

## Pull request register

"CI" lists the latest check states that GitHub reported on 2026-12-06. "Merge" is GitHub's mergeability against the PR's base.

| PR | Author | Base | Scope | Migrations | CI | Merge | Disposition |
| --- | --- | --- | --- | --- | --- | --- | --- |
| #65 | owenshenry | main | Edge operating layer docs in Business OS | none | Vercel preview only | conflict | SUPERSEDED candidate: Edge installations landed on `main` (`20260916032949`). Owner to close. |
| #88 | owenshenry | main | Shopify projection boundary | 2 | quality pass; admin preview fail | clean | SUPERSEDED candidate: `main` carries the same two migrations under later timestamps (32 and 3 differing lines). Owner to close after diff review. |
| #89 | owenshenry | main | Design stability tokens | none | quality pass | conflict | SUPERSEDED by W8 / #172 for tokens |
| #91 | owenshenry | main | Visual system stabilisation | none | quality pass; admin preview fail | conflict | SUPERSEDED by W8 / #172 |
| #92 | owenshenry | main | Admin visual unification | none | quality pass; admin preview fail | conflict | SUPERSEDED by W8 / #172 |
| #96 | owenshenry | main | Checkout retry persistence | 1 | quality pass | conflict | Reviewed by W1. `main` already has checkout idempotency (`20260911220653`, `20260911220755`). |
| #97 | owenshenry | main | Action execution substrate | 3 | quality pass | conflict | SUPERSEDED candidate: `main` has the action execution migrations with different content (262 and 64 differing lines). |
| #102 | owenshenry | main | Shop inside `apps/web` | 2 | quality pass; previews fail | conflict | SUPERSEDED: its two migrations are byte-identical to `main`'s `migrations_pending`. Shop in `apps/web` breaks the surface boundary. |
| #105 | owenshenry | main | Shop product house inside `apps/web` | none | quality pass | conflict | SUPERSEDED by `apps/shop` and #155 |
| #117 | Mfoxdavid | main | Edge assessment operational plane | 1 | quality pass; review fail; admin preview fail | conflict | DEFERRED: overlaps `main`'s pending `20260913100000_edge_assessment_runtime.sql`. Needs an owner decision before W2 absorbs it. |
| #123 | owenshenry | main | Hero backgrounds | none | quality pass; review fail | conflict | SUPERSEDED by #152 and W8 |
| #126 | owenshenry | main | Shop commerce foundation inside `apps/web` | none | quality pass; review fail | conflict | SUPERSEDED by `apps/shop` |
| #128 | owenshenry | #126 | Readiness commerce inside `apps/web` | none | quality pass; review fail | clean on #126 | SUPERSEDED with #126 |
| #131 | owenshenry | main | Shop standalone Next.js deployment contract | none | quality pass; review fail | conflict | Keep. Rebase onto `main`, then release step 2. |
| #132 | owenshenry | main | Corporate elite experience | none | quality pass; review fail | conflict | SUPERSEDED by #152 |
| #138 | owenshenry | main | Corporate identity convergence | none | rendered-browser fail | conflict | SUPERSEDED by #152 and #171 |
| #139 | owenshenry | main | Nigeria service intake | none | previews fail | clean | DEFERRED: business decision |
| #140 | owenshenry | main | Account signup clarity and recovery | none | quality pass; review fail | clean | Reconciled in W5 |
| #141 | owenshenry | docs/qpai-1-2-event-spec | Analytics package | none | quality fail | clean | DEFERRED: no consumer; failing quality |
| #142 | owenshenry | main | Phase 1 transaction integrity | 1 (`20261120120000`, same name as #144's) | quality pass; review fail | conflict | Reconciled in W1. Migration name collides with #144. |
| #143 | owenshenry | main | Launch-readiness evidence docs | none | quality pass; review fail | conflict | SUPERSEDED by this register |
| #144 | owenshenry | main | Transactional Stripe reconciliation | 2 | quality pass; review fail | conflict | Base of W1 |
| #145 | owenshenry | main | Five department experiences | none | quality pass; review fail | clean | Reconciled in W6 |
| #149 | owenshenry | main | Repository direction docs | none | quality and review pass | conflict | Keep; rebase |
| #152 | owenshenry | main | Corporate redesign | none | quality and rendered-browser pass | clean | Keep. Release step 6, then adopt W8 tokens. |
| #153 | owenshenry | main | Shop webhook hardening, catalogue grants | 1 | quality pass | clean | Reconciled in W1 |
| #154 | owenshenry | main | Password recovery, owner role guard | 1 | quality and rendered-browser pass | clean | Reconciled in W5. Two-transaction race test in W5. |
| #155 | owenshenry | main | Shop premium homepage | none | quality pass | clean | Keep for presentation. `departments.ts` collides with #166; W6 owns the module. |
| #156 | Mfoxdavid | main | Guest payment status minimisation | none | quality and rendered-browser pass | clean | Ready for review. Independent: release step 1. |
| #158 | Mfoxdavid | #144 | Monetary and terminal-state validation | 1 (same file name as #144's second) | quality pass | clean | Reconciled in W1 |
| #159 | Mfoxdavid | main | Caller-bound platform authority RPCs | 1 | quality pass | clean | Base of W4 |
| #160 | Mfoxdavid | main | Edge installed-channel authority | none | quality and rendered-browser pass | clean | Base of W2 |
| #161 | Mfoxdavid | main | Deals governed mutations | 1 | quality pass | clean | Base of W3 |
| #162 | Mfoxdavid | main | Customer identity and return authority | 1 | quality pass | clean | Reconciled in W5. W7 builds returns on it. |
| #163 | Mfoxdavid | main | Private product drafts | 1 | quality pass | clean | Base of W7 |
| #164 | Mfoxdavid | main | Publication authority | 1 | quality pass | clean | W7 |
| #165 | Mfoxdavid | #164 | Private editing and QA publication | 1 | quality pass | clean | W7 |
| #166 | Mfoxdavid | #145 | Canonical departments and keys | 1 | quality pass | clean | Partly SUPERSEDED by W6 (Home and Pet become Living aisles; adds Tech and Personal Care keys). |
| #167 | Mfoxdavid | #163 | Five draft departments in Admin | 1 | quality pass | clean | Partly SUPERSEDED by W6. Stacked on #163 but needs #166's migration. |
| #168 | Mfoxdavid | #165 | Supplier evidence and SKU selection | 1 | quality pass | clean | W7 |
| #169 | Mfoxdavid | #168 | Private media intake | 1 | quality pass | clean | W7 |
| #170 | Mfoxdavid | main | Integration of #159, #163 to #169, #145 | 8 | quality pass | clean | Verification evidence only. Not a release candidate; never merge. |
| #171 | owenshenry | main | Brand identity, Set Stone refinement | none | quality pass | clean | W8. Owner approval and professional clearance BLOCKED. |
| #172 | owenshenry | #171 | QVS 4 design system proposal | none | quality pass | clean | W8 |
| #173 | owenshenry | main | Database CI gate | 1 | database and quality pass | clean | W0. Release step 0. |

## Duplicate and conflicting work

- **Payments.** #142 and #144 both add `20261120120000_stripe_webhook_event_ledger.sql`. #144 and #158 both carry `20261121130000_stripe_webhook_atomic_reconciliation.sql`. Five PRs edit `apps/shop/api/commerce-webhook.ts` (#131, #142, #144, #153, #158). W1 produces one handler and one ledger.
- **Departments.** #145, #155, #166 and #170 edit `apps/shop/src/views/ShopElite.tsx`. #155 and #166 both add `apps/shop/src/lib/departments.ts`. #167 is stacked on #163 but depends on #166's constraint. Department rules exist in four places. W6 defines them once.
- **Admin catalogue.** Seven PRs edit `apps/admin/README.md` and five edit `apps/admin/src/app/commerce/products/[id]/page.tsx`. That is the #163 to #169 stack plus #88. W7 merges the stack in order.
- **Corporate.** Nine PRs edit `apps/web/src/components/Layout.tsx`, and eight edit `App.tsx`. #152 is the only current one. #102, #105, #126, #128, #123, #132 and #138 are superseded.
- **Design tokens.** #89, #91 and #92 each rewrite `packages/config/src/brand.css` and `stability.css`. They are superseded by #172 and the W8 candidate.
- **Migrations already on `main` under other timestamps.** #88 and #97 duplicate migrations that `main` already carries with different timestamps and content. #102's migrations are identical to `main`'s pending files. Their deployment state is unknown. Do not apply them again.

## Security findings

| Finding | Source | Owner | Status |
| --- | --- | --- | --- |
| Webhook ignores DB errors, non-atomic paid state, no amount or currency check, event id used as refund id | 2026-12-05 register | W1 | IMPLEMENTED in parts across #144, #158, #153; one architecture PLANNED |
| No payment event ledger on `main`; no fulfillment reconciliation after refund | 2026-12-05 register | W1 | PLANNED |
| Guest payment status leaks PII by session id | 2026-12-05 register | #156 | IMPLEMENTED, CI pass; review pending |
| Admin calls public RPCs that do not exist; no last-admin protection; audit not transactional; no aal2 | 2026-12-05 register, #159 | W4 | IMPLEMENTED in part (#159); rest PLANNED |
| Edge partial-write recovery, proxy trust and revocation races open; rate limits per installation | #160 | W2 | PLANNED |
| Deals: browser DML on graph tables, recursive participant policy, SECURITY INVOKER RPCs | 2026-12-05 register | W3 | IMPLEMENTED in part (#161); counteroffer, approval and confidentiality PLANNED |
| Customer self-policy lets a customer change status and identity fields; return rows writable | #162 | W5 | IMPLEMENTED (#162), CI pass |
| Workspace owner can be demoted concurrently | #154 | W5 | IMPLEMENTED (#154); race test PLANNED |
| Launch gate lost the supplier-approved check in `20260907235910` | 2026-12-05 register | W7 | PLANNED |
| Migration history needs a platform object to replay | this register | W0 | VERIFIED (CI); canonical body BLOCKED |
| API roles hold TRUNCATE on 22 public tables | this register | W0 | IMPLEMENTED and VERIFIED in CI; canonical grants BLOCKED |
| SQL tests never ran in CI | this register | W0 | VERIFIED fixed on #173 |

## Dependency-ordered release plan

Every step is a separate owner-approved merge. Before any migration is applied anywhere, the canonical project's migration ledger is compared with the files. Each step records its preview SHA, CI run, merged `main` SHA and production evidence separately.

0. **#173 database gate.** It changes no app. Before applying `20261206150000`, run the grant query in its header against the canonical project.
1. **#156.** Independent privacy fix.
2. **W4, Admin authority** (#159 plus audit and aal2), then **W5, identity and workspace authority** (#162, #154, #140). Every later authority check depends on these.
3. **W1, payments.** Then retire #142, #144, #153 and #158 as superseded by the merged result.
4. **W2, Edge**, and **W3, Deals.** These are independent of each other once step 2 is merged.
5. **W7, commerce operations** (the #163 to #169 stack plus inventory and returns). It depends on steps 2 and 3. #170 remains evidence.
6. **W6 phase 0** (display only), **#155** and **#152**. Taxonomy phases 1 to 4 each need separate owner approval.
7. **W8, QVS 4.** First the packages and imports behind the flag, which changes no production output. Activating the brand needs trademark clearance and owner approval.
8. **#131 Shop deployment contract** and the Deals hostname decision ([hostnames-and-repository.md](../design-system/hostnames-and-repository.md) on #172).

## Final acceptance requirements

| Requirement | How it is met | Status |
| --- | --- | --- |
| Complete migration history replays | `database` workflow | VERIFIED for `main` plus #173 on `c0c9ef1` |
| Real PostgreSQL concurrency | `supabase/tests/concurrency`, 8 sessions | VERIFIED harness (1 test); W1, W2, W3, W5 and W7 tests PLANNED |
| SQL authorization and isolation with real roles | `supabase/tests` | VERIFIED baseline; per-domain tests PLANNED |
| All six application builds | `quality` runs `pnpm check` (turbo `check`) | VERIFIED per PR in CI. Integration candidate PLANNED (W8). |
| Authenticated end-to-end journeys | Needs a non-production Quincestone Supabase project | BLOCKED: provider access |
| Payment sandbox reconciliation | Needs a Quincestone Stripe test account | BLOCKED: provider access. Mocked-provider and SQL tests PLANNED in W1. |
| Inventory consistency, Edge retry recovery, Deals negotiation integrity | W7, W2 and W3 concurrency tests | PLANNED |
| Responsive, accessibility, performance, visual regression | #172 harness; W8 cross-engine CI | VERIFIED for proposal pages; apps PLANNED |
| VoiceOver, NVDA, TalkBack, Safari on macOS, logo recognition | Needs devices and people | BLOCKED: not available to automated work |
| Independent security review | Reviewer outside this work | BLOCKED: needs an assigned reviewer |
| Documentation accuracy | This register and per-workstream docs | Updated as each workstream reports |
