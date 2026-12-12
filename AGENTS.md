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

## Financial and engineering assurance authority

- Follow the [financial infrastructure and provider strategy](docs/23_FINANCIAL_INFRASTRUCTURE_AND_PROVIDER_STRATEGY.md): Stripe first where eligible, Quincestone keeps canonical commercial records, the provider stays authoritative for provider-executed financial events. Do not build banking, payment processing, issuing, settlement, stored-value wallets or subscription billing where an eligible provider capability exists; pass the build-versus-buy gate before any new subsystem.
- Never assume a provider capability is available to Quincestone: eligibility depends on the verified legal entity and jurisdictions in the [provider register](docs/11_PROVIDER_REGISTER.md#financial-provider-eligibility-register). Never use another company's Stripe account, Supabase project or credentials. Never represent Quincestone as a bank, lender, card issuer, payment processor or regulated institution, or activate live financial products, without separate approval.
- AI agents, Core and Edge may recommend and prepare commercial actions but never complete a payment or other consequential financial action without explicit authority, policy checks, spending limits, idempotency and audit evidence.
- Record task status and exact evidence in the [execution register](docs/audit/2026-12-05-ecosystem-execution-register.md); extend it rather than creating a competing register.
- Neither role may redefine the approved architecture in an implementation PR or a review. Architecture changes go through the authoritative documents with owner approval.
- Passing CI is evidence, not acceptance. Acceptance needs an exact-head diff review, security-boundary review, test review and, for user-facing work, browser evidence.
- Codex is the primary implementation engineer; Blacksmith [code]smith is an independent reviewer when it did not author the change. Work authored by a reviewer requires a separate reviewer or human acceptance. GitHub is source authority; Blacksmith runners execute CI.
