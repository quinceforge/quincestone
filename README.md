# Quincestone

**Understand demand. Operate what happens next. Scale what works.**

Quincestone is a governed business and commerce ecosystem connecting people, businesses, products, services, opportunities and commercial relationships through coherent digital infrastructure. Its global ambition is to turn commercial intelligence into trusted participation, reliable transactions and sustainable economic value.

This institutional entry point defines enduring direction and governance. It does not certify operational availability. Approved behavior belongs to product specifications; system boundaries belong to canonical architecture; implementation and release claims require source, test and runtime evidence.

## Institutional purpose

Our vision is an interconnected commercial ecosystem in which individuals and organizations can discover value, establish trusted relationships and operate effectively across markets. Our mission is to understand demand, connect it to appropriate products and opportunities, and enable accountable execution and learning.

Our strategic objectives are to improve discovery, reduce commercial friction, strengthen customer and supplier relationships, enable productive business operations and expand responsibly into markets where genuine demand and sustainable economics support participation.

Our operating philosophy is intelligence before execution, trust before transactions, evidence before assumptions, value before monetization, security before convenience, quality before scale and accountability throughout operations. We favor durable customer value, truthful communication, accessible experiences and disciplined investment over superficial growth.

## Commercial ecosystem

Quincestone connects consumer commerce, business operations, negotiated transactions and governed intelligence. It is not merely a store, marketplace, directory or collection of unrelated applications.

The established product boundaries below provide the foundation for broader commercial participation. Individual selling, multi-merchant marketplaces, wholesale, procurement, professional services, opportunity matching and enterprise offerings are conditional expansion directions, not declarations of approved or operational features. Each requires an owning domain, approved specification, commercial and legal eligibility, and verified implementation.

Participants may include consumers, independent sellers, professionals, entrepreneurs, retailers, merchants, suppliers, manufacturers, distributors, wholesalers, service providers, procurement teams, enterprises and institutional, technology, logistics and payment partners. Access depends on identity, resource permissions, applicable policy and commercial eligibility, not merely registration.

## Product and application authority

| Experience | Enduring responsibility | Source |
| --- | --- | --- |
| Corporate — quincestone.com | Institution, trust, editorial, assessment, public intelligence and qualified product routing | [apps/web](apps/web/README.md) |
| Quincestone Shop — shop.quincestone.com | Product discovery and fixed-price commerce | [apps/shop](apps/shop/README.md) |
| Quincestone App — app.quincestone.com | Unified Personal and Business experiences | [apps/app](apps/app/README.md) |
| Quincestone API — api.quincestone.com | Governed programmable commerce and integrations | `apps/api` (target boundary) |
| Quincestone Deals / QDE — QuincestoneDeal.app | Negotiated commerce | [apps/deals](apps/deals/README.md) |
| Quincestone Admin — admin.quincestone.com | Internal platform control and governance | [apps/admin](apps/admin/README.md) |

These are approved target responsibility and domain contracts, not assertions of live routing or deployment. The canonical architecture distinguishes the approved target from transitional implementation. Shop and Deals are peers, not Business OS modules. Corporate owns no Shop catalogue or privileged operating authority. Quincestone App owns the personal relationship; authentication alone never grants workspace or platform authority. Authentication entry points and compatibility routes follow approved identity and release decisions; return destinations must be allowlisted.

### Quincestone Shop

Shop owns published-price product discovery, catalogue presentation, search, filtering, product information, variants, media, availability, bag, checkout and order experiences. Durable personal preferences, addresses, saved items, purchase history and support relationships belong to the personal experience in Quincestone App through governed interfaces.

The approved department direction is **DRIVE, HOME, PET, TRAVEL and WORK**. Canonical persisted identifiers, legacy aliases and migration compatibility belong to the commerce specifications and migration history; the department direction does not certify that a taxonomy migration has landed.

The customer journey must provide accurate product claims, transparent prices and delivery terms, accessible discovery, reliable checkout, order visibility, returns, refunds and support. No fabricated stock, reviews, discounts or product claims are acceptable.

### Quincestone Edge and Core

Edge is the governed operating layer between interaction and business action, within Quincestone Core. It is not an independent marketplace, generic chatbot or autonomous decision authority. Core owns intelligence, knowledge, policy, workflow, Human Review, ActionExecution, events, outcomes and trace contracts.

Demand enters through interactions; Edge structures context, understands intent, qualifies needs, consults approved knowledge, evaluates policy and routes work. Consequential action requires sufficient authorization and Human Review where required. Provider outcomes are reconciled and recorded before learning from results.

Approved business-owned websites may host workspace-bound Edge intake installations. Public installation keys identify channels, not identities or permissions. Public intake and authorized member operations use distinct governed interfaces. Origin checks are defense in depth; disabled or revoked installations fail closed. Businesses retain customer relationships and consequential authority. See the [Edge operating model](docs/EDGE_OPERATING_MODEL.md). Public traffic enters through `edge-channel-gateway`; authenticated workspace requests use `edge-workspace`. Both use the same governed operating pipeline and canonical backend. See [Edge architecture](docs/06_EDGE_ARCHITECTURE.md) and [Security and trust](docs/08_SECURITY.md) for intake and authorization contracts. Source implementation does not establish deployment or runtime verification.

Future commercial discovery, supplier intelligence, service inquiries and opportunity matching may use these primitives under approved product ownership; they do not transfer transaction or marketplace authority to Edge.

### Quincestone App — Personal and Business

One identity provides a default Personal experience and an authorized Business experience. A simple Personal / Business switch changes navigation and context, not identity or authority. Workspace and tenant concepts remain internal; show business selection only when multiple authorized businesses exist. Business onboarding is optional and progressive. Personal purchases, saved items, profile, settings and relationships remain private; business records require independently verified membership, role and resource ownership. Merchant and enterprise capabilities are business entitlements, not separate identity systems. The top-left menu opens contextual navigation containing the Personal / Business switch; the top-right profile opens the single identity experience. Mobile uses a dismissible drawer that closes after selection; tablet uses a collapsible drawer; desktop uses an expandable sidebar. Default to Personal and remember the last authorized context, falling back safely when access is revoked. Personal navigation prioritizes Overview, Discover, Orders, Saved items and My deals; Business prioritizes Overview, Edge, Customers, Products, Orders, Deals and Analytics, subject to approved functionality and permissions. Shop, support and settings remain accessible without duplicate menus. Provide keyboard access, focus restoration and screen-reader support. Avoid mandatory workspace creation, unnecessary cards and technical terminology.

The standalone Account project is being retired in favor of App; see the [retirement candidate](docs/QS-ALIGN-001-account-retirement-candidate.md). Personal account records remain intact. Independent migration, legacy redirects and rollback remain release gates. Dashboard is a feature, not a separate domain.

### Business OS and merchant infrastructure

The Business experience within Quincestone App owns authorized business operations: customers, demand, interactions, opportunities, knowledge, policies, workflows, review, actions, outcomes, calendar, analytics and integrations. Membership and resource permissions are server-authoritative.

Merchant onboarding, business verification, catalogue and inventory management, order operations, customer management, supplier relationships, business profiles, team permissions, reporting, agreements, analytics and automation are intended capability areas subject to product approval. Independent sellers, professional merchants and business teams must not inherit platform-operator authority. Entitlements and commercial eligibility are distinct from identity and membership.

#### Approved Business OS product direction — QS-BUSINESS-001

Quincestone Business is being developed to help small and growing businesses capture customer demand, organize accountable work, connect their operational information, understand commercial outcomes and act through governed human decisions. Its first repeatable pilot is a vehicle-service business; the operating architecture remains industry-independent.

The intended Business experience has six customer-oriented areas: **Overview**, **Customers**, **Work**, **Commerce & Finance**, **Intelligence** and **Settings**. Edge and Core provide intake, knowledge, policy, qualification, Human Review, authorized execution and durable trace beneath these experiences. Existing technical routes remain available during migration, and workspace selection must be explicit when multiple memberships exist.

The approved opportunity priorities are lost enquiries, work accountability, guided setup, customer history, financial visibility, software integration, supplier trust and customer-facing service progress. Subsequent capabilities include reusable industry templates and verified-record exports. The commercial model to validate combines recurring Business OS access, managed setup and integration services, and separately authorized commercial coordination.

**Product truth:** these are approved direction and capability targets, not claims of production availability, successful payments, automated execution or validated customer revenue. The first release must demonstrate the full Account → authorized Business → intake → qualification → assigned work → human decision → execution → persisted outcome → return loop in Dev with independent acceptance. See [QS-BUSINESS-001](docs/QS-BUSINESS-001-approved-product-architecture.md) for the canonical ownership, prioritization, release gates and marketing truth requirements.

### Deals and negotiated commerce

Deals owns discovery, buyer intent, seller offers, qualification, terms, counteroffers, negotiation, agreement, transaction, fulfillment and outcome for negotiated commerce. Core owns governed execution. Fixed-price purchases remain Shop's responsibility.

Commercial proposals, offers, revisions, approvals, expiration and accepted terms require explicit state transitions, version-bound decisions, immutable or appropriately versioned agreement evidence and attributable audit records. Reject stale approvals, unauthorized disclosure or modification, invalid transitions and duplicate execution. Disputes and exceptions require controlled review and reconciliation.

### Wholesale, procurement, services and opportunities

Wholesale and procurement are conditional business-commerce extensions: supplier discovery and qualification, sourcing, bulk catalogues, minimum order quantities, requests for quotation, commercial inquiries, negotiated pricing, purchase agreements, fulfillment and supplier performance. Fixed-price wholesale and negotiated purchasing must use their approved domain contracts rather than silently extending retail checkout.

Professional discovery, service inquiries, project opportunities, commercial collaboration, partnership discovery and reputation may support business development through approved discovery and relationship experiences. These directions do not authorize regulated employment, financial or professional services. No escrow, lending, financing or other regulated capability is implied.

### Quincestone API

The approved target apps/api at api.quincestone.com is shared infrastructure, not a seventh customer product or a second backend. Expose only approved versioned contracts for published catalogue discovery, authorized commerce, business, Deals, Edge, events, partner and agentic integrations. Inventory existing routes and functions before implementation; reuse domain services and canonical identity, enforce scoped authorization, tenant isolation, validation, rate limits, idempotency, signed webhooks, audit, observability and documented OpenAPI contracts. Internal application routes need not traverse the public gateway. Hosting and framework require evidence-based selection; activation requires independent security and release approval.

### Admin and developer experience

Admin is the internal control plane for platform health, assessment, catalogue and publication governance, commercial oversight, orders, risk, moderation, support, security, evidence and audit investigation. Separately granted operator authority is mandatory; customer identity and workspace administration are insufficient.

Developer integrations require documented APIs, versioned contracts, scoped credentials, webhook verification, integration tests, rate limits, lifecycle and deprecation policies. Shared interfaces must have real consumers and clear ownership.

## Commercial value and economics

Commercial models must reflect genuine value and sustainable economics. Direct product sales are consistent with Shop's established responsibility. Marketplace fees, merchant subscriptions, business memberships, wholesale and procurement services, professional services, premium visibility, intelligence, enterprise contracts, API access, automation and partnerships are potential models requiring separate approval. Pricing, fees, commissions, entitlements and contractual obligations belong to authoritative commercial specifications.

Product economics must trace supplier quotes, sourcing and landed costs, logistics, payment fees, taxes where applicable, selling prices, gross and contribution margins, discounts, promotional controls, returns exposure and inventory risk. Prices and financial amounts must use authoritative currency-aware representations, including integer minor units where applicable. Never trust browser totals or embed changing prices in institutional documentation. Financial reporting must distinguish gross merchandise value, revenue, fees, taxes, refunds and merchant proceeds according to approved accounting definitions.

## Catalogue and product lifecycle

The governed lifecycle is creation, private draft, editing, content and variant management, price and media review, supplier qualification, quality and economics approval, authorized preview, publication, updates, suspension and retirement.

Publication is an explicitly authorized server/database operation, not a browser status toggle. The established commerce launch gate requires sourcing verification, exact SKU, sample and quality checks, functional and packaging approval, media rights, economics, shipping, returns/warranty, price, content, final readiness and an active priced variant. Publication must fail closed when required evidence is missing. Drafts, internal costs, supplier evidence and private media must not enter public discovery or external catalogue feeds. Changes that invalidate approval require re-review under the governing policy. See [Admin control plane](docs/18_ADMIN_CONTROL_PLANE.md) and [database authority](docs/database.md).

## Transactions and financial integrity

Cart, checkout, order creation and ownership, payment initiation, fulfillment, cancellation, returns, refunds, disputes, reconciliation, transaction history and support require explicit authorized state transitions and durable evidence. Revalidate prices, currency, availability, shipping and tax before commitment. Preserve ownership and accepted terms; handle concurrency, retries, partial completion and unknown outcomes without duplicate charges or orders.

Stripe is the designated PaymentProvider in the canonical architecture, with alternatives subject to approval. Providers own their executed financial events; Quincestone owns canonical commercial records and reconciled outcomes. Checkout sessions and payment intents must be bound to authorized orders and participants. Verify webhook signatures, replay protection, event identity, idempotency, duplicate and out-of-order delivery, transactional processing, partial payments where supported, refunds, disputes and failure recovery. A redirect, browser flag or uncommitted ledger entry is not payment proof. Protect sensitive payment information and use provider-supported credential handling.

Agentic commerce distribution and agent-compatible checkout are conditional extensions of approved Shop catalogue and transaction authority. Machine payments and agent wallets require separate eligibility, scoped spending authority, policy, reconciliation and human oversight. Provider availability does not establish merchant eligibility or activation. Quincestone is not represented as a bank, payment processor, escrow provider or lender.

## Fulfillment and logistics

Inventory availability and allocation, preparation, shipping, tracking, delivery exceptions, customer notifications, returns and reverse logistics require accountable ownership and auditable state. Distinguish Quincestone-operated, merchant-operated and third-party fulfillment in approved contracts. Never promise stock, delivery dates or logistics coverage without evidence. Reconcile inventory and fulfillment with order and payment state; provide recovery and support for exceptions.

## Trust, reputation and experience

Trust is a shared capability, not a badge without evidence. Identity, business and merchant verification, supplier qualification, authenticity, quality, customer reviews and professional reputation have distinct meanings. Account verification does not prove product authenticity or transaction legitimacy. Reviews and claims require provenance, moderation and abuse controls. Fraud indicators require appropriate investigation, not automatic unsupported accusations. Provide reporting, dispute resolution, transparent terms and accountable support.

Public experiences communicate institutional purpose, products, business solutions and trust information. Customer experiences prioritize discovery, saved items, checkout, order transparency and support. Merchant experiences prioritize authorized operations, relationships and actionable analytics. Administrative experiences prioritize safe decisions and evidence. All must use coherent design foundations and accessible interactions.

## Intelligence and responsible AI

Intelligence supports demand understanding, semantic discovery, recommendations, market research, supplier and sourcing intelligence, pricing analysis, customer assistance, inventory forecasting, fraud indicators, workflow automation and business decision support where approved.

AI is advisory unless an explicitly authorized execution contract permits action. Apply scoped permissions, data minimization, prompt-injection defenses, input and output validation, approved knowledge provenance, model evaluation, accuracy and cost monitoring, human oversight, audit traces and failure recovery. Generated information is not independently verified evidence. A model score cannot authorize payments, agreements, privileged actions or production changes. Edge recommends and routes; policy, authorized humans and governed execution determine action.

## Architecture and shared platform

Quincestone uses modular product boundaries and one canonical backend, not a database per application. Logical commercial domains do not imply new applications or microservices.

```mermaid
flowchart TB
  Web[Corporate] --> Shop[Shop]
  Web --> Deals[Deals / QDE]
  App[Unified App: personal and business] --> Shop
  App --> Deals
  Partners[Approved external integrations] --> API[Quincestone API]
  API --> Core
  Admin[Admin control plane] -. governs .-> Shop
  Admin -. governs .-> Deals
  Shop --> Core[Core: policy, workflow, execution and trace]
  Deals --> Core
  App --> Core
  Admin --> Core
  Core --> Data[One Quincestone Backend]
  Core --> Providers[Governed provider adapters]
  Artemis[Artemis: independent verification] -. verifies .-> Core
  Artemis -. verifies .-> Providers
  Artemis -. verifies .-> Shop
```

The [canonical architecture](docs/00_COMPANY_ARCHITECTURE.md) owns the detailed layer map and product contracts. [One Quincestone Backend](docs/03_ONE_QUINCESTONE_BACKEND.md) establishes one Supabase project named quincestone, one Auth authority, one migration history, canonical entities and shared event, outcome, trace and audit foundations. Product isolation uses schemas, functions, grants, RLS and authorized server commands. Exceptions require an approved architecture decision covering synchronization, residency, recovery and decommissioning.

APIs, search, storage, events, payments, intelligence and observability require explicit owners and versioned contracts. Canonical entities must not be copied into competing stores; projections need provenance, refresh behavior and mutation restrictions. Prefer operational simplicity, portability and maintainable interfaces over premature distribution.

### Repository topology and providers

The canonical source is remote main in [quinceforge/quincestone](https://github.com/quinceforge/quincestone). The target topology has six physical applications including apps/api, after verified retirement of apps/account. Existing applications use React/Vite or Next.js as appropriate; API runtime and hosting decisions are governed by the API specification and verified release evidence. Shared packages are packages/ui, packages/types, packages/config and packages/intelligence. Supabase migrations and Edge Functions reside under supabase. Shared packages require documented public exports, explicit workspace dependencies and server/client separation.

GitHub governs source; Supabase supplies backend infrastructure; Vercel supplies deployment infrastructure; Stripe supplies payment capability. Resend, Google, Shopify, Colibrì and Ever Gauzy have bounded provider roles where approved and verified. Colibrì and Ever Gauzy are replaceable capabilities, not product or policy authorities. OpenAI and other intelligence providers, Codex engineering tooling and GitHub Actions are subject to approved integration and assurance boundaries. Artemis is the canonical engineering assurance plane. Provider selection considers security, reliability, performance, cost, scale, portability, data ownership, maturity and maintenance. See the [provider register](docs/11_PROVIDER_REGISTER.md) and [deployment evidence](docs/09_DEPLOYMENT_AND_ENVIRONMENTS.md) for configuration and readiness, not this README.

## Identity, security and data governance

Authentication establishes a principal; server-side membership, resource permissions, roles, policy and entitlements establish authority. Separate individual, workspace, merchant, service and platform-operator permissions. Use scoped sessions, safe continuations, least privilege, tenant isolation, auditable privileged access and MFA where required. Browser visibility, supplied IDs and role claims never authorize actions.

Mandatory security controls include RLS on exposed data, minimum grants, safe privileged functions, server validation, output encoding, encryption in transit and at rest as appropriate, secret management, secure uploads and storage, dependency and supply-chain security, rate limits, abuse prevention, signed webhooks, replay protection, transaction integrity, audit logs, vulnerability management, monitoring, incident response and tested backup/recovery. Publishable keys do not grant commercial authority; secret and service-role credentials remain in controlled servers. Preserve existing remediation programmes and fail closed on missing authority.

Data owners define classification, provenance, accuracy, access, retention, portability, controlled deletion and recovery for product, customer, merchant, supplier, commercial and financial records. Migrations must be reviewed, replayable and reconciled against the exact canonical project before release. Never apply Quincestone migrations to an unrelated project. Protect commercially sensitive data and personal information; retain audit evidence according to applicable obligations. Respect intellectual property and licensing of product information, images, software and datasets.

See [identity and access](docs/04_IDENTITY_AND_ACCESS.md), [security and trust](docs/08_SECURITY.md) and [database authority](docs/database.md). No security certification or compliance status is implied.

## Regulatory, ethical and global market boundaries

Market entry requires applicable consumer protection, product safety and authenticity, advertising, privacy, data protection, intellectual property, marketplace obligations, payments, taxation, import/export restrictions, sanctions, restricted-goods rules, professional-services requirements, commercial contracts and fair competition review.

Prohibit counterfeit goods, fraud, deceptive pricing, misleading claims, impersonation, unlawful data collection, unauthorized disclosure and unauthorized financial services. Restricted or regulated capabilities remain unavailable until separately approved.

Global architecture must accommodate localization, multiple currencies, regional availability and pricing, geographic discovery, logistics, tax, regional providers, partnerships and cross-border participation. Expansion follows demonstrated demand, sustainable economics, legal and technical readiness, qualified partners, operational capacity and customer support. Global ambition does not mean worldwide service availability.

## Brand and design foundations

Quincestone's approved identity and QVS design foundations must communicate trust, authenticity, precision, commercial authority, functional clarity and premium quality. Shared typography, color, marks, iconography, layout, imagery, motion, navigation, forms, product presentation, data visualization and components must remain coherent across surfaces. Respect approved assets and licensing; candidate identities do not replace approved branding without authorization.

Favor lean navigation, progressive disclosure, generous spacing and coherent light and dark modes. Design for responsive behavior, keyboard access, meaningful focus, screen readers, contrast, zoom, touch and reduced motion. Customer, merchant and operator interfaces may differ in purpose without inventing incompatible visual systems.

## Documentation and engineering governance

| Authority | Responsibility |
| --- | --- |
| README | Enduring institutional direction and entry map |
| [AGENTS.md](AGENTS.md) | Mandatory repository engineering instructions |
| [Canonical architecture](docs/00_COMPANY_ARCHITECTURE.md) | Product, Core, provider and verification boundaries |
| [One Quincestone Backend](docs/03_ONE_QUINCESTONE_BACKEND.md) | Shared backend hard boundary |
| Application READMEs and approved product specifications | Local responsibilities and approved behavior |
| [Database authority](docs/database.md), source migrations and contracts | Data ownership and schema evidence |
| [Security](docs/08_SECURITY.md) | Security requirements |
| [Provider register](docs/11_PROVIDER_REGISTER.md) | Provider authority and dated evidence |
| [Deployment](docs/09_DEPLOYMENT_AND_ENVIRONMENTS.md) and [release process](docs/12_RELEASE_PROCESS.md) | Environment, release and runtime evidence |

Source and tests establish implemented behavior; approved specifications establish intended behavior. Historical phase documents and release records do not override current authorities. Investigate conflicts explicitly, record decisions and update the owning document rather than create parallel documentation systems.

Engineering prioritizes correctness, security, reliability, accessibility, performance, maintainability, interoperability, testability, simplicity and progressive evolution. Govern dependencies through the root lockfile, manage technical debt deliberately and preserve working capabilities. Critical operations model failure, concurrency, retries, duplicate execution, degradation, recovery and unauthorized access.

### AI-assisted engineering and accountability

Human owners establish strategy, product direction, commercial policy and release authority. Architecture defines boundaries; implementation agents such as Codex implement scoped changes; Artemis coordinates deterministic CI, ecosystem verification, advisory AI review and separate independent assurance. ChatGPT may support strategy, architecture and documentation. No tool or agent may independently accept its own work or authorize a merge or production release.

Before implementation, inspect current source, instructions, specifications, existing behavior, open work, dependencies and acceptance criteria. Do not restart programmes, duplicate functionality, invent architecture, remove established behavior, bypass controls, fabricate results, conceal limitations, commit secrets or mutate production without authorization. Reports distinguish verified facts, changes, tests executed, assumptions, blockers, risks and approvals.

Accountable ownership must cover strategy, product, architecture, engineering, commerce, operations, finance, security, data, AI, experience, legal/compliance, infrastructure and release. Consequential decisions are attributable, documented and reviewable. Unresolved decisions remain explicit.

### Development and environments

Maintain reproducible onboarding, dependency installation, environment configuration, database initialization, safe test data, application startup, automated tests and production builds through application READMEs and maintained engineering instructions. The root lockfile is authoritative. Never depend on undocumented local secrets or unauthorized production resources.

Separate local, shared development, testing, preview, staging and production according to approved environment architecture. Isolate credentials, data and provider modes; use safe test records, controlled access, migration governance, environment-specific monitoring and accountable deployments. Preview must not mutate production customer, commerce or financial systems without explicit authorization.

### Execution and assurance

Follow the canonical sequence: inspect reality, define authority, model state, implement vertically, verify evidence, document truth, release safely and learn from outcomes.

Establish requirements, verify repository state, align architecture, define scope, assess dependencies and acceptance criteria; implement the smallest complete vertical slice; test and verify security; update documentation; submit a focused PR; obtain independent acceptance and merge authorization; verify release artifacts; obtain production deployment authorization; verify production and record evidence.

Test unit, integration, end-to-end, API contracts, database migrations, authorization and tenant isolation. Cover catalogue publication, lifecycle, pricing, checkout, payments, webhooks, orders, refunds, cancellations, negotiations, merchant and Admin operations. Include security regressions, accessibility, responsive behavior, performance, failure recovery and exact-release verification. Test critical journeys through authoritative persistence and state transitions, not only presentation.

CI/CD must enforce approved protected-branch and required-check policies, formatting, static analysis, type checking, tests, builds, dependency and secret scanning, migration validation, documentation consistency and independent review. Use GitHub-hosted Actions runners and Artemis evidence gates; external proof services are not required to establish this scoped source evidence. Preserve approved branch controls until the replacement checks are independently verified and authorized. Controlled deployment and rollback require evidence and authorization; automation never bypasses institutional controls.

### Operational reliability

Define measurable service objectives, accountable ownership and escalation in operational documentation. Monitor availability, structured logs, errors, performance, database, storage, search, event processing, providers, orders, reconciliation, inventory, security and cost. Maintain incident response, backup verification, disaster recovery, business continuity and customer support. Unknown outcomes remain unknown until reconciled.

## Dependency-driven capability programme

These are enduring readiness gates, not a replacement roadmap or a claim that stages are complete. Existing approved programmes retain their scope and dependency order. The [master execution programme](docs/QS-ALIGN-001.md) governs transition dependencies and acceptance gates.

| Stage | Capability gate |
| --- | --- |
| A — Institution | Identity, governance, architecture, design, development and security baseline |
| B — Shared platform | Identity, authorization, interfaces, data, storage, search and audit |
| C — Commerce | Catalogue, economics, Admin publication, discovery, checkout, payments and orders |
| D — Operations | Inventory, fulfillment, delivery, returns, refunds, support and reporting |
| E — Business and merchants | Participation, profiles, suppliers, workspaces, operations, analytics and entitlements |
| F — Edge and opportunities | Governed discovery, relationships, collaboration, services and negotiated deals |
| G — Wholesale and procurement | Qualified sourcing, bulk commerce, RFQs and agreements |
| H — Intelligent commerce | Demand, product, supplier and business intelligence; governed automation |
| I — Enterprise and global | Regional commerce, localization, partnerships and approved integrations |
| J — Advanced ecosystem | Only after validated demand, approved specifications, sustainable economics, security, legal and operational readiness |

## QS-ONE-001 — One Quincestone consolidation programme

The approved target is one institution with distinct Corporate, Shop, App (Personal and authorized Business), Deals, API and Admin surfaces, shared governed Core and one canonical backend. Preserve working source and data; consolidate duplicated identity, navigation, contracts and design primitives without restarting the estate.

The dependency order is identity and authorization → shared Core/API → Shop purchase-to-service → Business enquiry-to-outcome → Deals/Admin → unified experience → truthful Corporate. Each release unit must deliver its **complete assigned customer outcome**, not only source changes, and must be improved when testing reveals quality, accessibility or operational deficiencies. No unfinished or independently unverified unit may be reported as fully complete.

The [QS-ONE-001 governance and reconciliation contract](docs/QS-ONE-001-consolidation-and-completion-governance.md) specifies KEEP / CONSOLIDATE / COMPLETE / RETIRE / DEFER decisions, evidence requirements, release boundaries and PASS / PARTIAL PASS / BLOCKED reporting. It does not authorize a global merge, production migration or payment operation.

## Definition of done and production readiness

A capability is complete only with approved behavior, complete journeys, correct commercial logic, server authorization, validated contracts, security, accessibility, responsive interfaces, reliable integrations, transaction integrity, automated tests, verified errors, monitoring, documentation, independent review and required approvals. Placeholders, mocks and demonstrations do not establish production functionality.

| Gate | Required evidence |
| --- | --- |
| Product | Approved behavior and complete journeys |
| Engineering | Implementation, builds and required checks |
| Security | Authorization, protected data, secure configuration and resolved blockers |
| Commerce | Approved catalogue, economics, prices, inventory and transaction flows |
| Financial | Payment verification, reconciliation and refund integrity |
| Data | Validated schemas, safe migrations, access controls and recovery |
| Integration | Provider permissions, configuration and tested behavior |
| Commercial | Approved terms, pricing, policies and customer obligations |
| Regulatory | Applicable jurisdiction-specific approvals |
| Operational | Monitoring, support, incident response, recovery and ownership |
| Release | Explicit authorization and exact-artifact evidence |

A specification is not implementation; implementation is not production readiness; readiness is not commercial authorization. Provider availability is not activation. Use the canonical status vocabulary: IMPLEMENTED, CONFIGURED, DEPLOYED, CONNECTED, VERIFIED, PLANNED, DEFERRED, BLOCKED and SUPERSEDED, as defined in the architecture and release process. Record changing status, supported markets and operational evidence in designated records.

## Contributions, security disclosure and intellectual property

Contributors must follow repository instructions, respect product boundaries, protect customer and commercial information, maintain working capabilities, document decisions, provide reproducible evidence, disclose limitations and respect applicable agreements and intellectual property.

Do not publish vulnerability details, credentials, personal or payment information or exploit evidence in public issues. Follow the approved security reporting process when established; if no verified private reporting channel is available, seek an authorized channel before transmitting sensitive material. Do not invent contact details.

Repository access does not independently grant rights to reproduce, redistribute or commercially exploit source, brand assets, designs, institutional materials, commercial intelligence, customer or supplier information, imagery, third-party software or licensed datasets. Applicable repository licensing and agreements govern use; no unverified ownership, registration or license claim is made.

## Institutional commitment

Quincestone commits to intelligent commerce, trusted commercial relationships, sustainable business infrastructure, responsible innovation, disciplined engineering and meaningful global economic participation. Our measure of progress is genuine commercial value supported by evidence, not the number of applications, integrations or promises.

This charter evolves when approved institutional direction, product boundaries or enduring governance materially change.
