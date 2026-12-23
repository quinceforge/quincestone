# Quincestone repository instructions

These rules apply repository-wide. More specific application instructions may add constraints but may not contradict the [canonical ecosystem architecture](docs/00_COMPANY_ARCHITECTURE.md).

## Product boundaries

- Treat remote `main` in [`quinceforge/quincestone`](https://github.com/quinceforge/quincestone) as canonical source authority. Record source, provider, deployment and runtime evidence as described in the [release process](docs/12_RELEASE_PROCESS.md).
- Target six applications: `apps/web`, `apps/shop`, `apps/app`, `apps/deals`, `apps/admin`, `apps/api`. The standalone Account source is retired in the approved PR #205 candidate; preserve legacy-domain navigation compatibility until verified App migration and explicit cutover approval.
- `apps/web` owns only institutional `quincestone.com`; `apps/shop` owns product discovery and fixed-price commerce at `shop.quincestone.com`.
- Quincestone App owns the target Personal relationship and authorized Business context. Personal identity never grants business or platform authority by itself. The legacy production Account domain is a transitional routing concern; do not infer deployed App parity from source retirement.
- Shop delegates authentication and durable customer relationships to the canonical identity experience, using App Personal routes and allowlisted return destinations; retain legacy-domain compatibility only until the verified cutover. Never accept an arbitrary return URL.
- Business within App owns authorized business operations. Server-authoritative membership follows authentication. The API exposes governed versioned interfaces without duplicating backend authority.
- Quincestone Deals / QDE owns negotiated commerce and is a peer of Shop, not a Business OS module.
- Quincestone Admin is an internal control plane. Ordinary identity or workspace membership never implies platform-operator authority.
- Quincestone Core owns governed intelligence/execution primitives. Edge recommends and routes; it does not become consequential authority.
- Edge business installations are approved, workspace-bound intake channels, not additional products. A public installation key identifies a channel; never treat it, its origin, or session/request identifiers as membership or authorization. Anonymous requests enter only through `edge-channel-gateway`; authenticated workspace requests use `edge-workspace`. Both share the governed server-side pipeline and canonical backend. See [Edge architecture](docs/06_EDGE_ARCHITECTURE.md).
- Artemis verifies Layers 2–6 through automated evidence and separate independent acceptance; it is not runtime product authority. Never self-certify.
- Colibrì and Ever Gauzy are replaceable providers below governed interfaces. Neither owns Quincestone UX, policy or authorization.

## Approved Business OS product and marketing governance — QS-BUSINESS-001

- Use [the approved Business product architecture](docs/QS-BUSINESS-001-approved-product-architecture.md) as the product direction for Business within the unified App. It does not supersede server authority, schema ownership or existing production contracts.
- Prioritize one complete Account → authorized Business → intake → qualification → work → human decision → authorized execution → persisted outcome → return loop before expanding speculative modules.
- Present six user-facing areas: Overview, Customers, Work, Commerce & Finance, Intelligence and Settings. Preserve deep links and do not conflate navigation with tenant or platform authorization.
- Treat multi-workspace context as explicit. Never silently select the first membership when authority is ambiguous. Fail closed and offer authorized workspace selection.
- Reuse transactional Edge intake, idempotency, existing execution infrastructure, Supabase authorization and Stripe payment boundaries. Do not create duplicate business records, ledgers, payment processors or AI action authority.
- Mark every capability PROPOSED, SOURCE IMPLEMENTED, DEV VERIFIED, PRODUCTION VERIFIED or PAID PILOT VERIFIED based on evidence. Corporate marketing must not claim roadmap features as live.
- Business OS subscriptions, managed services and sourcing fees are business-model hypotheses until separately approved and verified. Do not publish pricing, create subscriptions, charge, lend or provide escrow under this direction.
- Require independent Artemis exact-source acceptance, hosted Dev evidence and explicit release approval before production migration, payment, product publication or consequential action.

## Authority and truth

- Enforce the [One Quincestone Backend](docs/03_ONE_QUINCESTONE_BACKEND.md) boundary: one canonical Supabase project named `quincestone`, one Auth authority, one migration history, and one canonical record per real-world entity.
- Never create a product-specific Supabase project or database without an approved architecture decision record. Never apply Quincestone migrations to Neptlium or any project whose exact name was not verified as `quincestone`.
- Keep browser access publishable-key and RLS constrained. Secret/service-role credentials and consequential mutations belong only in authorized server boundaries.
- Use only **IMPLEMENTED**, **CONFIGURED**, **DEPLOYED**, **CONNECTED**, **VERIFIED**, **PLANNED**, **DEFERRED**, **BLOCKED** and **SUPERSEDED** as defined in the canonical architecture.
- Never infer persistence from frontend success, payment from a redirect, production from a preview, or authorization from browser-supplied roles/IDs.
- Never fabricate products, suppliers, inventory, reviews, metrics, transactions, customers, integrations, outcomes or verification.
- Keep privileged credentials and supplier/internal evidence server-side. Never commit or print secrets.
- Enforce price, payment, agreement, workspace, review and action state at server/database boundaries.
- Consequential workflows require explicit policy, sufficient authority, idempotency, audit evidence and Human Review where required.

## QS-ONE-001 — complete assigned work before declaring completion

Follow [the canonical consolidation and complete-work contract](docs/QS-ONE-001-consolidation-and-completion-governance.md) for every engineering assignment. Define the exact customer outcome, scope, environment, dependencies and acceptance gates before editing. Improve deficient implementation within authorized scope rather than shipping a minimally literal but poor result.

Do not label an assignment complete until its exact final commit passes all applicable build, lint, typecheck, integration, database, security, accessibility and rendered checks; its intended runtime journey is verified; independent Artemis and human acceptance are recorded; and any explicitly authorized production release is verified with rollback. Never self-certify or substitute an earlier commit's green checks.

When a check is pending, a provider blocks execution, or the environment is inaccessible, report the truthful `PARTIAL PASS` or `BLOCKED` verdict with evidence and the next action. Do not promise background execution without an active automation. Preserve all existing approval boundaries; broad mandates do not authorize destructive changes, live payments or unreviewed production promotion.

## Engineering workflow

Follow: **inspect reality → define authority → model state → implement vertically → verify evidence → document truth → release safely → learn from outcomes**.

For significant work:

1. Fetch and inspect remote `main`, the worktree, open PRs and relevant runtime state.
2. Identify the owning surface, trusted authority and complete state/failure model.
3. Implement the smallest complete vertical slice; do not stop at UI-only success.
4. Test static, behavior, accessibility, integration and runtime boundaries.
5. Run `pnpm check`; record exact environmental blockers and safe equivalents if it cannot execute.
6. Use a focused branch and PR. Do not contaminate unrelated active PRs or force-push shared history.
7. Verify the exact preview SHA, required CI, merged `main` SHA and production domain separately.
8. Record blockers and deferred work without upgrading their status.

The root lockfile is the only dependency authority. Shared capabilities must have documented public exports, explicit workspace dependencies for workspace consumers, and real consumers. Enforce server/client boundaries at the public entry points and keep privileged code and credentials server-side. Preserve repository conventions and working boundaries unless inspected evidence supports a focused improvement.

## Approved transition authority — QS-ALIGN-001

The target is Quincestone App at `app.quincestone.com` with one identity and lean Personal and Business contexts, switched inside the top-left contextual navigation; profile remains top-right. Business selection appears only for multiple authorized businesses. Internal workspace membership and resource authorization remain server-enforced. The stand-alone Account source is retired in the approved candidate; the legacy domain remains a compatibility concern until independently verified migration and explicit cutover authorization. `apps/api` at `api.quincestone.com` is the planned governed, versioned integration boundary, not a second backend or mandatory proxy for internal routes. Shop and Deals remain peers; Admin remains internal; Core, Edge and Artemis boundaries remain unchanged. Where earlier surface descriptions conflict, they describe the transitional implementation, not the approved target. Follow the dependency and acceptance gates in [QS-ALIGN-001](docs/QS-ALIGN-001.md). No runtime activation is implied.

The owner has approved retiring the standalone Account source/project, as represented in PR #205. App now owns the Personal source implementation. Legacy domain attachment, compatibility redirects, auth recovery and the production cutover remain subject to independent parity and separate release authorization.

Follow the [commerce release work order](docs/12_RELEASE_PROCESS.md#commerce-release-work-order) for Admin-to-Shop and payment changes.
