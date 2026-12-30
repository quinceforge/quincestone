# Quincestone repository instructions

These rules apply repository-wide. More specific application instructions may add constraints but may not contradict the [canonical ecosystem architecture](docs/00_COMPANY_ARCHITECTURE.md).

## Product boundaries

- Treat remote `main` in [`quinceforge/quincestone`](https://github.com/quinceforge/quincestone) as canonical source authority. Record source, provider, deployment and runtime evidence as described in the [release process](docs/12_RELEASE_PROCESS.md).
- Target six applications: `apps/web`, `apps/shop`, `apps/app`, `apps/deals`, `apps/admin`, `apps/api`. Preserve `apps/account` as a transitional compatibility surface until verified migration and explicit retirement approval.
- `apps/web` owns only institutional `quincestone.com`; `apps/shop` owns product discovery and fixed-price commerce at `shop.quincestone.com`.
- Quincestone App owns the target Personal relationship and authorized Business context. Personal identity never grants business or platform authority by itself. Legacy Account retains its existing duties during migration.
- Shop delegates authentication and durable customer relationships to the canonical identity experience, retaining existing Account routes until verified App migration through allowlisted return destinations. Never accept an arbitrary return URL.
- Business within App owns authorized business operations. Server-authoritative membership follows authentication. The API exposes governed versioned interfaces without duplicating backend authority.
- Quincestone Deals / QDE owns negotiated commerce and is a peer of Shop, not a Business OS module.
- Quincestone Admin is an internal control plane. Ordinary identity or workspace membership never implies platform-operator authority.
- Quincestone Core owns governed intelligence/execution primitives. Edge recommends and routes; it does not become consequential authority.
- Edge business installations are approved, workspace-bound intake channels, not additional products. A public installation key identifies a channel; never treat it, its origin, or session/request identifiers as membership or authorization. Anonymous requests enter only through `edge-channel-gateway`; authenticated workspace requests use `edge-workspace`. Both share the governed server-side pipeline and canonical backend. See [Edge architecture](docs/06_EDGE_ARCHITECTURE.md).
- Artemis verifies Layers 2–6 through automated evidence and separate independent acceptance; it is not runtime product authority. Never self-certify.
- Colibrì and Ever Gauzy are replaceable providers below governed interfaces. Neither owns Quincestone UX, policy or authorization.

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

## QS-ONE-001 — Complete-work engineering governance

Follow [the canonical complete-work contract](docs/QS-ONE-001-consolidation-and-completion-governance.md) and [dependency register](docs/QS-ONE-001-dependency-register.md). Define the assigned end-to-end outcome, scope, environment, dependencies and acceptance gates before editing. Improve inadequate implementation within authorized scope instead of shipping a literal but poor result.

Never declare PASS before exact-final-SHA build, lint, typecheck and applicable database, security, responsive and runtime checks; independent Artemis evidence and human acceptance; and verified production deployment where authorized. A queued, failed or missing check is not a pass. Report PARTIAL PASS or BLOCKED with evidence rather than fabricating completion. Preserve existing product, tenant, payment, publication and production authorization boundaries.

## QS-ADS-001 commercial discovery guardrails

The [intent-driven commerce specification](docs/QS-ADS-001-intent-commerce-governance.md) is approved strategic direction, not authorization to launch advertising. Organic discovery and product suitability must not be manipulated by sponsorship. Do not serve sponsored placements, create advertiser campaigns, charge fees, target sensitive attributes or share private conversations with advertisers without separately approved implementation, privacy and legal review. Preserve Shop, Business, Edge, Admin and Core ownership and all existing publication/payment gates. Treat future capability claims as PROPOSED until independently verified.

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

The target is Quincestone App at `app.quincestone.com` with one identity and lean Personal and Business contexts, switched inside the top-left contextual navigation; profile remains top-right. Business selection appears only for multiple authorized businesses. Internal workspace membership and resource authorization remain server-enforced. `apps/account` and its domain remain compatibility surfaces until independently verified migration and explicit retirement authorization. `apps/api` at `api.quincestone.com` is the planned governed, versioned integration boundary, not a second backend or mandatory proxy for internal routes. Shop and Deals remain peers; Admin remains internal; Core, Edge and Artemis boundaries remain unchanged. Where earlier surface descriptions conflict, they describe the transitional implementation, not the approved target. Follow the dependency and acceptance gates in [QS-ALIGN-001](docs/QS-ALIGN-001.md). No runtime activation is implied.
