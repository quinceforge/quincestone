# Reference study for QVS 4

Research input. Nothing in this document is IMPLEMENTED or VERIFIED Quincestone behaviour. It records what public reference pages and official design documentation showed on one day, the principle behind each observation, and how Quincestone will translate that principle into its own, original design. It informs the [QVS 4 proposal](../README.md) (**PLANNED**); it does not change it.

Rule for every row below: we study structure, protocol and workflow, never surface. No third-party text, imagery, code, layout or asset is reused. Third-party screenshots were inspected only inside the temporary sandbox and are not stored in this repository.

## 1. Method

| Item | Value |
| --- | --- |
| Date | 2026-12-06 |
| Tool | REA CLI 7.0.0, `capture-browser-scenario`, run from an isolated install with its own temporary home directory, so no other agent configuration was touched |
| Browser | Chromium 149.0.7827.55 (from `records[0].normalized_result.browser.version` in every evidence file), headless launch |
| Viewports | 1440x900 at device scale factor 1; 390x844 at device scale factor 2 |
| Scenario | Open the public URL, wait 4000 ms, capture at end: URL, screenshot, accessibility tree (ARIA snapshot), DOM |
| REA defaults kept | Locale en-US, timezone UTC, light colour scheme, `reduced_motion: reduce`, service workers blocked |
| Extraction | Python over `records[0].normalized_result.steps[-1].artifacts`: landmarks, navigation labels and depth, heading levels, button and link counts, price strings, footer groups, skip links (tree and DOM), mobile menu controls |
| Documentation | Official design and product docs read with a plain HTTP fetch: Linear Method and Concepts, Stripe Dashboard basics and Stripe Apps design, Apple HIG Privacy, Google Account Help (Advanced Protection), Docusign envelope status codes, Cloudflare roles and audit logs, Odoo Activities, Shopify Polaris references |
| Evidence location | a sandbox-local evidence directory only (55 files, see section 4). Nothing from it is committed |

Limitations:

- **Headless and emulated.** Only viewport width and pixel ratio were changed for mobile. No mobile user agent or touch emulation, so the 390 px captures show responsive CSS, not user-agent-specific mobile sites.
- **Reduced motion.** REA requests `prefers-reduced-motion: reduce`, so animated heroes were captured in their reduced state.
- **Public pages only.** No sign-in, no form submission, no interaction beyond waiting. Signed-in products (Stripe Dashboard, Cloudflare dashboard, Linear app, Odoo app, Google and Apple account consoles, Docusign signing) are studied through their official public documentation, not their live UI.
- **Blocked pages were not worked around in the browser.** Odoo returned HTTP 403 to headless Chromium; Alibaba served a slider verification challenge on two pages. These are recorded as blocked or partial. The Odoo Activities documentation page had already been read with the plain documentation fetch before the 403 was known; it returned normally with no challenge, and its use is labelled below so the owner can drop it if preferred.
- **A snapshot in time.** Marketing pages change weekly; counts are indicative, not stable facts.
- **No user research.** Nothing here measures Quincestone customers. Principles are hypotheses to test, not validated needs.

### 1.1 Structure matrix (desktop capture unless noted)

Counts come from the 1440 px accessibility tree. "Skip link" means a link whose name starts with "skip" or "jump" was present in the tree (the DOM was also searched for Apple and Stripe, with the same result). "Mobile menu control" is the labelled button found in the 390 px tree.

| Page | Skip link | `main` landmark | `h1` count | Buttons / links | Footer links | Mobile menu control (390 px) |
| --- | --- | --- | --- | --- | --- | --- |
| Apple home | no | yes | 1 | 14 / 106 | 76 | "Menu" icon button beside Search and Bag |
| Stripe home | no | yes | 1 | 27 / 167 | 89 | "Toggle navigation menu" |
| Stripe pricing | no | no | 129 | 65 / 313 | 84 | "Open mobile navigation" |
| Shopify home | yes | yes | 1 | 1 / 107 | 26 | "Menu" |
| Shopify pricing | yes | yes | 1 | 1 / 88 | 26 | "Menu" |
| Shopify Polaris docs | yes | yes | 1 | 16 / 88 | 0 | "Open navigation menu" |
| Apple Store | no | yes | 1 | 38 / 174 | 85 | "Menu" icon button beside Search and Bag |
| Linear home | yes | yes | 1 | 66 / 65 | 41 | no labelled menu button found; Log in and Sign up stay visible |
| Linear Method | yes | yes | 1 | 2 / 60 | 41 | no labelled menu button found |
| Linear docs | yes | yes | 1 | 4 / 93 | 0 | no labelled menu button found; Sign up stays visible |
| Linear pricing | yes | yes | 1 | 58 / 64 | 41 | no labelled menu button found |
| Google Account landing | yes | yes | 1 | 12 / 16 | 6 | "Open the navigation drawer" |
| Material Design 3 home | yes | yes | 1 | 7 / 36 | 16 | "open menu" plus search |
| Apple Account | no | yes | 1 | 3 / 25 | 8 | "Menu"; local nav (sign in, create, FAQ) stays |
| Apple HIG | yes | yes | 1 | 14 / 116 | 67 | "Menu" plus per-section toggles |
| Alibaba Trade Assurance | no | no | 1 | 8 / 36 | 19 | none found; search field stays |
| Alibaba RFQ (behind challenge) | no | no | 0 | 2 / 11 | 10 | none found |
| Alibaba home (behind challenge) | no | yes | 0 | 4 / 80 | 0 | none found |
| Docusign home | yes | yes | 1 | 24 / 104 | 68 | "Open Menu"; "Try for Free" stays visible |
| Docusign eSignature | yes | yes | 1 | 22 / 116 | 71 | "Open Menu" |
| Stripe Dashboard docs | yes | no | 1 | 13 / 173 | 6 | none found; breadcrumbs remain |
| Stripe Apps design docs | yes | no | 1 | 14 / 141 | 6 | none found |
| Cloudflare docs | yes | yes | 1 | 31 / 206 | 44 | "Open navigation" plus "Jump to section" combobox |
| Cloudflare home | no | yes | 2 | 23 / 60 | 44 | "Open menu"; Login and Search stay visible |

Reading the matrix:

- Skip links are common on documentation and product sites and absent from several flagship marketing homes. QVS 4 keeps `SkipLink` mandatory on every surface.
- Every captured site collapses to a single menu control at 390 px, and the stronger ones keep one primary action visible beside it (sign up, try, bag). QVS 4 rule in [navigation.md](../navigation.md) ("primary actions stay reachable") is consistent with this.
- Heading discipline varies widely (one page has 129 level-1 headings; two challenge-blocked pages have none). QVS 4's "one `h1` per page" rule stands.
- Footer size tracks breadth of offering (6 links for a focused account landing, more than 80 for broad commerce). Quincestone footers should stay proportionate to what is real today.

## 2. Findings by surface

Quincestone translation constants used throughout: Forest `#146B5A`, Charcoal `#18221E`, Chalk `#F5F2E9`, Mineral `#DFE8E1`, Deep Forest `#10231D`; Quince gold `#D9AA47` restricted to brand moments, never status; Inter and JetBrains Mono; tight radius (0 to 6 px for controls and cards) to echo the square stone in the Set Stone symbol; light default, Admin dark. Honesty rules: no invented products, suppliers, reviews, metrics, claims or customers; Edge recommends and routes but never approves; consequential actions show the accountable human.

### 2.1 Corporate web (quincestone.com)

| Reference | URLs studied | Observed structure | Principle | Original Quincestone translation |
| --- | --- | --- | --- | --- |
| Apple | apple.com | Landmarks: `navigation "Global"`, `main`, `contentinfo` containing a `Footnotes` region before a `navigation "Apple Directory"`. Desktop global nav: 11 category links, each paired with a separate disclosure button for its flyout, plus Search and Bag buttons. One `h1` (brand), `h2` per large tile, `h3` per small tile. Footer: 11 `h3` groups, about 76 links; at 390 px the same groups become buttons (accordion). Mobile header: logo plus three icon buttons (Search, Bag, Menu). No skip link found in the tree or DOM. | Separate "go to" from "open menu" so a link always navigates and a button always discloses. Put substantiation (footnotes) next to the claims they qualify. A deep directory footer carries the full IA so the header can stay short. | Header keeps the five existing destinations (Platform, Edge, Business, Commerce, Deals). Where a destination has a menu, the label is a link and a separate chevron button opens the panel. Footer is a directory grouped by surface (Shop, Account, Business OS, Deals, Company, Legal) that collapses to disclosure groups below 768 px. Any factual statement on the site carries a numbered note in a Notes region citing its source; statements without a source are not published. `SkipLink` remains first focusable, which Apple's page lacked. |
| Stripe | stripe.com, stripe.com/pricing | Banner: 4 disclosure buttons (Products, Solutions, Developers, Resources) plus a Pricing link, then Sign in and Contact sales. 390 px: logo plus one toggle button. Homepage: `h1`, `h2` sections, `h3` capability cards, named `region`s for customer stories; hero has 2 CTAs (filled primary, outlined secondary) and a precise running statistic above the headline; a logo strip follows. Footer: about 89 links in 7 groups. No skip link found. Pricing page: more than 100 level-1 headings and no `main` landmark in the tree; one headline rate card plus a "custom" card. | Lead with one sentence of what the company does, then let capability cards carry detail. Keep the header to four or five buckets. Counter-lesson: a pricing page whose headings are all level 1 is not navigable by headings. | Institutional hero: a plain statement of what Quincestone is, set in Inter on Chalk with the Set Stone construction lines in Forest as the only graphic. One primary CTA (filled Forest) and at most one secondary (outlined). No live counters, client logos or customer stories until each is VERIFIED and approved; the space is held by a short "how Quincestone works" sequence (Shop, Account, Business OS, Deals). Strict heading outline: one `h1`, sections `h2`, cards `h3`. |

### 2.2 Shop (shop.quincestone.com)

| Reference | URLs studied | Observed structure | Principle | Original Quincestone translation |
| --- | --- | --- | --- | --- |
| Shopify | shopify.com, shopify.com/pricing | "Skip to Content" is the first element. Banner holds a pre-rendered mega menu (about 45 links, each with a title and one-line description) plus Pricing, Enterprise, Log in and a primary sign-up link. 390 px: logo plus Menu. Headings nest `h1` to `h4`. Footer: 26 links in 4 groups. Pricing: tier cards with monthly price, trial terms in text, a "compare all features" section and an FAQ. | Menu items explain themselves (label plus one line). Plans are compared side by side with the same attributes in the same order, and long-tail questions go to an FAQ rather than into the cards. | Department menu items get a label and one factual line about what the department contains today, sourced from the catalogue, with "Planned" shown in text for Work and Tech. Product comparison uses a fixed attribute order per department (price, dimensions, materials, delivery, returns). A Help section answers delivery and returns questions; no promotional claims inside product cards. |
| Shopify Polaris | polaris.shopify.com (now lands on shopify.dev/docs/api/polaris) | Docs layout: banner, sidebar `navigation`, `main`, `navigation "On this page"`, skip link. Content states that one UI framework built on web components serves several surfaces (admin, checkout, customer accounts, point of sale), each with its own subset of components. | One design system, explicit per-surface subsets. A component allowed in one surface is not automatically allowed in another. | QVS 4 keeps one token and component source but publishes a per-surface allowlist (for example, price and add-to-bag only in Shop; agreement and counteroffer only in Deals; authority banner only in Admin). This is already implied by the two shells in [navigation.md](../navigation.md); the study supports making the allowlist explicit in [components.md](../components.md). |
| Apple Store | apple.com/store (apple.com/shop paths observed) | Landmarks: Global nav, `main`, `navigation "Product"` (horizontal category rail, image plus label, Next button), `navigation "Quick Links"` (store finder, order status, shopping help, returns, saved items), Breadcrumbs, footer. `h1` page name, about 8 `h2` themed shelves, product cards in horizontal lists. Price pattern: "From" price, monthly alternative and lease alternative, each with a superscript footnote marker resolved in the footer. Product images carry long descriptive alt text. Card eyebrow labels such as "new" are marked up as `h3` headings. 390 px: icon-only header; rail and shelves scroll horizontally. | Category first, then shelves. Service tasks (order status, returns, saved) sit one tap from the store front. Every price qualifier is footnoted. Counter-lesson: a badge marked as a heading pollutes the outline. | Shop front: `DepartmentNav` rail for Drive, Living, Travel, Work, Tech as squared Mineral tiles with text labels and `aria-current`; no product photography until real, approved media exists (labelled neutral placeholders per [imagery.md](../imagery.md)). A Quick links row (Orders, Returns, Saved, Help) routes Orders and Saved to Account via the allowlisted return. Fixed price shown as one server-authoritative figure; no "from" or financing language unless a real variant or finance product exists. Tags like "New" are text tags, never headings. |

### 2.3 Account (individual identity)

| Reference | URLs studied | Observed structure | Principle | Original Quincestone translation |
| --- | --- | --- | --- | --- |
| Google Account | myaccount.google.com (signed out, landed on google.com/account/about), support.google.com/accounts (Advanced Protection FAQ), m3.material.io | Public landing: "Jump to Content" skip link, banner nav (overview, privacy, passkeys, sign-in, create account) and one primary "go to your account" link; 390 px uses a navigation drawer button. `main` has one `h1`, about 8 `h2` sections, and three `tablist`s with labelled `tabpanel`s. Every animation exposes play-pause, stop and loop buttons. Footer: 6 links. Help article: numbered steps that name the exact UI labels, a "before you enrol" checklist (recovery email and phone), and stated consequences of stronger protection. Material 3 home: skip link, `main` named "Main Content", a pause control on video. | Security as a ladder: prepare recovery first, then strengthen. Explain consequences before the change. Give people control over motion. | Account Security page orders tasks: recovery method, then passkey, then optional stronger options, each with a plain consequence line ("signing out other sessions will..."). Status figures come only from the server (sessions, methods), never estimated. Any animated illustration ships with a visible pause control and honours reduced motion ([motion.md](../motion.md)). Help content uses numbered steps that name Quincestone's exact labels. |
| Apple Account | account.apple.com, Apple HIG (developer.apple.com/design/human-interface-guidelines, Privacy page) | Landing: Global nav plus a `navigation "Local"` (product name, sign in, create account, FAQ); `main` with one `h1`, a single primary Sign In button and two `h3` value points (control, privacy); minimal footer (8 links). 390 px: global nav collapses to Menu; local nav stays. HIG site: "Skip Navigation" link, sidebar sections (Getting started, Foundations, Patterns, Components, Inputs, Technologies) with a filter. HIG Privacy guidance: ask only for data you need, ask in context rather than at launch, write purpose strings as active sentences, a pre-permission screen has exactly one button that leads to the system prompt, prefer passkeys over passwords, avoid custom authentication schemes. | One account, one primary action, a short promise. Consent is requested at the moment of need, honestly worded, with no manipulative second button. | Account landing (signed out) has one `h1`, one primary action (Sign in) and one secondary (Create account), and two factual statements about what Account holds (orders, saved items, security) and what it never grants (business or platform authority). Permission and data requests appear only when a feature needs them, with an active-voice purpose line. Confirmation screens carry one forward action plus Cancel, never a decoy. Passkeys are the preferred sign-in method in copy and order. |

### 2.4 Business OS (authorized workspaces)

| Reference | URLs studied | Observed structure | Principle | Original Quincestone translation |
| --- | --- | --- | --- | --- |
| Linear | linear.app, linear.app/method, linear.app/docs/conceptual-model, linear.app/pricing | Dark marketing site. Skip link first. Banner: 2 disclosure buttons (Product, Resources), 4 links, Log in, Sign up; 390 px keeps only home, Log in and Sign up visible. The hero renders a live, accessible product UI (its `navigation` exposes Inbox, My issues, Reviews, a Workspace group with Initiatives and Projects, and Favorites) rather than a static image. A notifications region advertises a keyboard shortcut. Footer: 41 links in 5 groups. Method: build for the people doing the work, purpose-built over infinitely flexible, do not invent terms, simple first then powerful, one named owner per project and issue. Concepts: workspace contains teams; teams own workflows, triage and cycles; views are lenses on the same work. Pricing: 4 tiers, per user per month. | Fixed vocabulary and one owner per item. Personal queues (inbox, assigned to me) sit above shared structure. Views do not change the work, only the lens. | Business OS keeps its canonical vocabulary (Command Center, Interactions, Traces, Escalations, Operational signals, Knowledge, Policies, Workflows, Integrations) and does not rename it per customer. Every escalation has exactly one accountable human owner shown by name. Sidebar order: personal queue first ("Assigned to me"), then Operate, Govern, Platform. Saved views filter and group without mutating records. When we show the product on Corporate web it is the real component library with labelled illustrative data, never a doctored screenshot. Light default, Forest accents on Chalk, not Linear's dark-first look. |
| Odoo | odoo.com (blocked), odoo.com/documentation Activities page (read via plain documentation fetch, see Limitations) | Headless capture: HTTP 403 at both viewports for both URLs. Documentation: activities can be scheduled from a record's chatter (its activity log), kanban, list and a dedicated activity view; due state uses green (future), orange (today) and red (overdue) consistently across all apps; a header indicator aggregates Late, Today and Future counts per app; activity types can chain a follow-up as either "suggest" or "trigger". Docs IA groups cross-app basics as "essentials" (stages, activities, reporting, search filter and group, keyboard shortcuts). | Every record carries its own history and next steps. Due-state semantics are global, not per module. Automation can suggest or act, and the difference is explicit. | Each Business OS record (escalation, workflow run, integration) has a Timeline panel: who did what, when, with Edge entries labelled "Edge recommended" and the human decision recorded separately. Due state is global and never colour alone: icon plus text ("Overdue", "Due today", "Scheduled") with Forest, amber and red tokens. Workflow steps declare "Edge suggests" (human acts) or "Runs automatically" (only where policy allows and audit is recorded); consequential steps always require Human Review. |

### 2.5 Deals (negotiated commerce)

| Reference | URLs studied | Observed structure | Principle | Original Quincestone translation |
| --- | --- | --- | --- | --- |
| Alibaba | tradeassurance.alibaba.com, rfq.alibaba.com, alibaba.com | Trade Assurance (captured): banner "Main navigation" with text and image search; no `main` landmark; `h1`, then a four-step protection sequence as `h3`s (order, pay through the platform, funds held, refund if terms are not met), coverage categories as linked cards, repeated "learn how it works" CTAs implemented as a button nested inside a link, help resources, a group-site footer. RFQ and home: a slider verification challenge was served (not bypassed). Behind the overlay the RFQ page is a single free-text and file composer with no headings and no `main`; the home page shows dense category and price tiles with minimum order quantities, and many image links whose accessible name is "Decorative image" or "banner". | Explain the protection process as numbered stages before asking for commitment. A request for quote can start from plain language. Counter-lessons: density, missing landmarks, nested interactive elements, and decorative alt text used as link names. | Deals Trust page explains only protections that exist, as a numbered sequence mirroring the real state model (draft, offer, counteroffer, agreement, fulfilment), each stage linked to its policy. Protections that are not IMPLEMENTED are not shown, or are shown as PLANNED in text. "Create deal" starts with one plain-language description field, then structured fields (quantity, timing, terms) under proper headings inside `main`. One CTA per section, no badge stacks, no unverified supplier tiles. |
| Docusign | docusign.com, docusign.com/products/electronic-signature, developers.docusign.com (envelope status codes) | Skip link first. Two navigations: a resource nav (sales phone, search, support, access documents, log in) and a primary nav (3 disclosure buttons, 2 links, then Contact Sales, Buy Now, Try for Free). At 390 px: Open Menu plus "Try for Free" stays visible. Footer: 68 links in about 8 groups. eSignature page: 3 plan cards with per-user monthly price and a billing-period toggle. Developer docs define envelope states precisely: created (draft), sent, delivered (all recipients viewed, not email delivery), signed (transient), completed, declined, voided (with reason, including expiry), correct (sender editing; signing paused). | Agreements need an exact, auditable state vocabulary where each state means one thing. Keep the main action visible on small screens. | Deal and agreement states are defined once, server-authoritative and shown with shape plus text in a `Stepper`: Draft, Sent, Viewed, Countered, Accepted, Signed by all, Completed, Declined, Withdrawn, Expired, Correcting. "Viewed" never implies "delivered" or "agreed". Withdrawn and Expired always show a reason. On mobile the next valid action for the current party stays in view; actions the party cannot take are explained, not hidden. |

### 2.6 Admin (internal control plane, dark)

| Reference | URLs studied | Observed structure | Principle | Original Quincestone translation |
| --- | --- | --- | --- | --- |
| Stripe Dashboard and Stripe Apps | docs.stripe.com/dashboard/basics, docs.stripe.com/stripe-apps/design | Docs pages: skip link, `navigation "Documentation topics"`, breadcrumbs; at 390 px only breadcrumbs remain as a landmark. Dashboard IA per docs: primary group (Home, Balances, Transactions, Customers, Product catalog), Shortcuts (pinned and recently visited), Products group, settings split into Personal, Account and Product; Workbench logs every API request; sandboxes separate test from live; `?` lists keyboard shortcuts; team roles limit access. Apps design: custom styling intentionally limited to protect contrast and consistency; a side-by-side drawer view is the default, a focus view with a blocking backdrop is used for start-to-finish tasks; settings are a separate view. | Inspect in context, decide in focus. Separate live from test unmistakably. Constrain styling where accessibility and trust matter. | Admin uses a side panel to inspect an Edge assessment next to its source record, and a focused full-height view (blocking backdrop) for any consequential decision such as passing a launch gate or approving media; the focused view names the reviewing human, shows the Edge recommendation as advice, and requires an explicit human action. An environment bar is always visible. Admin settings split into Personal, Platform and Surface. Shortcuts: pinned and recent pages. |
| Cloudflare | developers.cloudflare.com (fundamentals, roles, audit logs), cloudflare.com | Docs: skip link; banner (Docs, Directory, API, SDKs, Changelog, Search, GitHub, Log in); sidebar with a filter field; page actions; breadcrumb; pagination; "On this page"; Edit page and Report issue links. 390 px: Search plus Open navigation, and a "Jump to section" combobox. Roles doc: account-scoped, domain-scoped and resource-scoped roles, many with a read-only twin, and a dedicated audit-log viewer role. Audit logs doc: search by user and domain, date range filter, CSV export, stated retention period. Marketing home: an emergency "under attack" link sits in the header beside Login and Contact sales; plan tiers show monthly prices as `h4`s. | Least privilege by scope, read-only by default, audit as a first-class role. Emergency paths are one click from anywhere. | Admin roles are scoped (platform, surface, resource) with read-only as the default grant and a separate Audit viewer role; ordinary Account or workspace membership grants nothing here. Audit log: filter by actor, target, action, surface and date; export; retention shown only once a retention policy is approved. A persistent "Incident" entry in the Admin header opens the runbook and pause controls. Dark Deep Forest and Charcoal shell is the authority cue; Quince gold is not used for status or alerts. |

### 2.7 Strongest principles carried forward

| Surface | Principle | Source of the principle | Where it lands in QVS 4 (PLANNED) |
| --- | --- | --- | --- |
| Corporate web | Every claim is substantiated next to where it is made | Apple footnotes region | Notes region in `SiteFooter`; content rule in governance |
| Corporate web | Link navigates, button discloses; keep top level to five buckets | Apple global nav, Stripe banner | `SiteHeader` menu anatomy |
| Shop | Department first, then shelves; service tasks one tap away | Apple Store category rail and Quick Links | `DepartmentNav`, Quick links row routing to Account |
| Shop | Compare like with like in a fixed attribute order | Shopify pricing comparison | Product comparison table in [forms-and-tables.md](../forms-and-tables.md) |
| Shop | One system, explicit per-surface component subsets | Polaris references | Per-surface allowlist in [components.md](../components.md) |
| Account | Prepare recovery before strengthening security; state consequences | Google Account Help | Security page task order and copy |
| Account | Ask in context, one honest forward action, prefer passkeys | Apple HIG Privacy | Permission and confirmation patterns |
| Business OS | Fixed vocabulary and one accountable owner per item | Linear Method | Escalation owner field, glossary lock |
| Business OS | Each record carries its own timeline; due state is global | Odoo Activities docs | Timeline panel; due-state tokens with icon and text |
| Deals | One exact state vocabulary, each state meaning one thing | Docusign envelope statuses | Deal and agreement `Stepper` states |
| Deals | Explain protection as numbered stages before commitment | Alibaba Trade Assurance | Trust page, limited to IMPLEMENTED protections |
| Admin | Inspect in context, decide in focus | Stripe Apps ContextView and FocusView | Side panel versus focused decision view |
| Admin | Least privilege by scope, read-only by default, audit as a role | Cloudflare roles and audit logs | Admin role model and Audit log filters |

## 3. What we deliberately do not borrow

Corporate web
- Apple's product-led hero: it depends on real product photography Quincestone does not have yet.
- Stripe's animated gradient artwork and live counters: decorative motion and unverifiable figures conflict with the honesty rules and reduced-motion defaults.
- Customer logo strips and outcome stories until each customer, figure and permission is VERIFIED.
- Hiding the skip link or omitting it (observed on both Apple and Stripe home pages).

Shop
- Financing, lease and "from" price constructions without a real product behind them.
- Ratings, review counts and "best seller" badges: no verified reviews exist.
- Badge text marked up as headings; long promotional shelves ("holiday picks") without real inventory.
- Shopify's AI-assistant framing in the storefront.

Account
- Autoplaying feature animations as the main explanation of security.
- Consumer ecosystem breadth (devices, media, payments) that Quincestone Account does not own.
- Any pre-permission screen with a second, decoy button.

Business OS
- Linear's dark-first aesthetic and its marketing hero mock data presented as a live product.
- Odoo's colour-only due-state cues and module sprawl; Business OS is not an ERP.
- Unbounded flexibility (per-team renaming of core objects).

Deals
- Alibaba's density, badges, minimum-order tiles, banner carousels and image links named "Decorative image".
- Escrow or money-back language unless the protection is IMPLEMENTED and contracted.
- Docusign's three simultaneous header CTAs (Contact, Buy, Try); Deals shows one next action.

Admin
- Stripe's brand-colour app indicators: Admin has one authority identity, not per-tool colour.
- Cloudflare's very large role catalogue as a starting point; Quincestone starts with few, well-scoped roles.
- Any pattern that lets an automated assessment appear as an approval.

Accessibility counter-lessons observed in the captures (none of these will appear in QVS 4)
- Skip link missing on flagship marketing pages (Apple home, Apple Store, Apple Account, Stripe home and pricing, Cloudflare home, Alibaba).
- No `main` landmark (Stripe pricing and docs pages, Alibaba Trade Assurance and RFQ).
- Heading misuse: more than 100 level-1 headings on one pricing page; badge text as `h3`; pages with no headings at all.
- Nested interactive controls (a button inside a link) and image links whose accessible name is "Decorative image" or "banner".
- Looping carousels whose cloned slides are exposed to assistive technology, so the same "show customer story" controls appear twice in the tree (Cloudflare home).

## 4. Evidence index

### 4.1 Official documentation read (plain HTTP fetch, no browser)

| Reference | URL | What was taken (principle level only) |
| --- | --- | --- |
| Linear | https://linear.app/method, https://linear.app/method/introduction | Principles and practices: purpose-built, no invented terms, simple first, single owner |
| Linear | https://linear.app/docs/conceptual-model | Workspace, teams, issues, triage, projects, initiatives, cycles, views |
| Stripe | https://docs.stripe.com/dashboard/basics | Dashboard IA, shortcuts, settings split, Workbench logs, sandboxes, keyboard help |
| Stripe | https://docs.stripe.com/stripe-apps/design | Limited custom styling, ContextView, FocusView, SettingsView |
| Apple | https://developer.apple.com/design/human-interface-guidelines/ (Privacy page, via its public JSON) | Request in context, purpose strings, single-button pre-alert, passkeys |
| Google | https://support.google.com/accounts/answer/7539956 | Recovery before enrolment, consequences stated, numbered steps |
| Docusign | https://developers.docusign.com/docs/esign-rest-api/esign101/concepts/envelopes/status-codes/ | Envelope state vocabulary and meanings |
| Cloudflare | https://developers.cloudflare.com/fundamentals/manage-members/roles/ | Account, domain and resource scoped roles; read-only twins; audit viewer role |
| Cloudflare | https://developers.cloudflare.com/fundamentals/account/account-security/review-audit-logs/ | Audit log search, date filter, export, stated retention |
| Odoo | https://www.odoo.com/documentation/latest/applications/essentials/activities.html | Activities, chatter, global due-state colours, suggest versus trigger (headless browser was blocked; see Limitations) |
| Shopify | https://polaris-react.shopify.com/foundations/information-architecture (redirected to shopify.dev Polaris references) | One framework, per-surface component subsets |
| Docusign | https://support.docusign.com (signing experience article) | Not usable: the support site returned a script error page to the fetch; no content taken |

### 4.2 REA captures

All files live in the sandbox-local evidence directory (named `r1-<reference>-<d|m>`); they are sandbox-local and not committed. Status: captured means the final step completed with accessibility, DOM, URL and screenshot artifacts.

| Reference | URL | Viewport | REA evidence_id | Capture status |
| --- | --- | --- | --- | --- |
| Apple | https://www.apple.com/ | 1440x900 @1x | `ev_5ff768b2d3562d02f8fc56f34b5a7ad4907a833d1ec8814413dde4001a29b33c` | captured |
| Apple | https://www.apple.com/ | 390x844 @2x | `ev_c525e282b09833afb0031471547003fb6445410dfa987c2bb39aa06cb5b19bcf` | captured |
| Stripe | https://stripe.com/ | 1440x900 @1x | `ev_656bb12d0844a16898ef392f35d12955e4cdabd12beac16449012d62156c6709` | captured |
| Stripe | https://stripe.com/ | 390x844 @2x | `ev_6fe38e243b87cda08b488a24647da7133d7a81c8b559158b73f2c399142738d9` | captured |
| Shopify | https://www.shopify.com/ | 1440x900 @1x | `ev_a3fd005cf63409723be528946707ad8c84c6562c487a942b0c7826eaa90fab3a` | captured |
| Shopify | https://www.shopify.com/ | 390x844 @2x | `ev_124be4fc84a1698471e899787e9264b0337feb48b619ad9340fb43fc6d76460d` | captured |
| Shopify Polaris | https://polaris.shopify.com/ (landed on https://shopify.dev/docs/api/polaris) | 1440x900 @1x | `ev_f59823d714a407249f9fc281d79bc79658cc7d30071f0a90583807100597d3c3` | captured |
| Shopify Polaris | https://polaris.shopify.com/ (landed on https://shopify.dev/docs/api/polaris) | 390x844 @2x | `ev_723a94cb4ee28d86e686fb2b00d2d474e1fd7eef46709693882a56c9964e82e4` | captured |
| Apple Store | https://www.apple.com/store | 1440x900 @1x | `ev_0c08037eece8c0e83c1033e38623e1b1c714777db079d8f65c40f9e1c00a652f` | captured |
| Apple Store | https://www.apple.com/store | 390x844 @2x | `ev_5d392406d2a05ae3f41311e978cb5d01fdb7b7802d02821bf8f84b206bbf0461` | captured |
| Linear | https://linear.app/ | 1440x900 @1x | `ev_592f920cd4064dcbd095dad4772c657f49089bc67e16adc932c2e177fc741d7e` | captured |
| Linear | https://linear.app/ | 390x844 @2x | `ev_daab02670aed4d018398a0b772996f8570949b28ef0d095469de1ab76c2f5bf3` | captured |
| Linear | https://linear.app/method | 1440x900 @1x | `ev_bc50d1cbc193ae51c1312e7d9b6cf901b6ea1e7c279c5bc4b81ad87212423303` | captured |
| Linear | https://linear.app/method | 390x844 @2x | `ev_ede0e2bd7010f35f1bbc2f0f51798800ac9eefe017df1f2072b4faf046199422` | captured |
| Odoo | https://www.odoo.com/ | 1440x900 @1x | `ev_0a122458810098906ea757d67f2dffd0a601d0a9b26e989dfab3b850218a5020` | blocked: HTTP 403 page served to headless Chromium |
| Odoo | https://www.odoo.com/ | 390x844 @2x | `ev_2d3eee0ce39fd95a6a638a4e9d29a1f6e99db5c845cc81fd1dc1f6041d2ecf63` | blocked: HTTP 403 page served to headless Chromium |
| Google Account | https://myaccount.google.com/ (landed on https://www.google.com/account/about/?hl=en-US) | 1440x900 @1x | `ev_65497a6f2d0329010185f3140af5f8179c3e2d8909d0ccf1e71414cbf35fdcb7` | captured |
| Google Account | https://myaccount.google.com/ (landed on https://www.google.com/account/about/?hl=en-US) | 390x844 @2x | `ev_2afca47610275190c213987b9191a6c59a51dd66a41857595d0a8668d9d11218` | captured |
| Google Account | https://www.google.com/account/about/ | 1440x900 @1x | `ev_49953b0f7d3e92937018b0652bf70a5bf662051b8de6e79181b7d2904bab8204` | captured |
| Google Account | https://www.google.com/account/about/ | 390x844 @2x | `ev_70b04f149abfb95b51064558de61dc734f413329ea757624dd940c18fb581520` | captured |
| Apple Account | https://account.apple.com/ | 1440x900 @1x | `ev_a5f70b6b746d29c33d58cdf78f047694e366c4a2758e4df590eb84b46e16108f` | captured |
| Apple Account | https://account.apple.com/ | 390x844 @2x | `ev_d68e068bc46d6f83feb4015039a3e6bcd284b79af99d30f7557f7ab635cae5fb` | captured |
| Alibaba | https://tradeassurance.alibaba.com/ | 1440x900 @1x | `ev_bbe6620ed523b5fcd9644dc358ef78d35dd28289471fc737435d33b70683d056` | captured |
| Alibaba | https://tradeassurance.alibaba.com/ | 390x844 @2x | `ev_162ba7485c6686ffac4bff7ea032413ab05aaaf59d93b7628f26e7e7574d2375` | captured |
| Alibaba | https://rfq.alibaba.com/ | 1440x900 @1x | `ev_db72b0a493729ce895d1b85cd3f2949242f6a13a773057239c792ead785b1aa4` | partial: site served a slider verification challenge; not bypassed; only structure behind the overlay recorded |
| Alibaba | https://rfq.alibaba.com/ | 390x844 @2x | `ev_6f90cd65f39be72e2b523c75a0e85beb469053bdcdba1e0906914531f40e3641` | partial: site served a slider verification challenge; not bypassed; only structure behind the overlay recorded |
| Docusign | https://www.docusign.com/ | 1440x900 @1x | `ev_0633b55b07f0a506ae4829bb7cb42d0af10430c5d9e29f41488e90911f4552cd` | captured |
| Docusign | https://www.docusign.com/ | 390x844 @2x | `ev_b91ed5c78b81d40beb61c2f9167eebb26e2b34a74ebf0149db0d51974147ff16` | captured |
| Stripe Dashboard docs | https://docs.stripe.com/dashboard/basics | 1440x900 @1x | `ev_c3329e9325985e11e69c6fc76ab118fd3aee981e87691b7fcabfddc9f4723fc9` | captured |
| Stripe Dashboard docs | https://docs.stripe.com/dashboard/basics | 390x844 @2x | `ev_50305802da452fa92bcfabef604f3b3d7bf6cd050968701a0e8f69b32338ecdb` | captured |
| Cloudflare | https://developers.cloudflare.com/fundamentals/ | 1440x900 @1x | `ev_cd85e9ef2b7061d2546d2d1ca8e7475cd677714cac2c9962248f3502c6e62e3f` | captured |
| Cloudflare | https://developers.cloudflare.com/fundamentals/ | 390x844 @2x | `ev_b1678efad6e5b183fa4e9b6d77208e09b11bd0a9c64d116753dced7415451980` | captured |
| Odoo | https://www.odoo.com/documentation/latest/applications/essentials/activities.html | 1440x900 @1x | `ev_7ec0c4a49cd0d49d718659645eab20f517cadf2cc15433ef77126528e78744a0` | blocked: HTTP 403 page served to headless Chromium |
| Odoo | https://www.odoo.com/documentation/latest/applications/essentials/activities.html | 390x844 @2x | `ev_6cf2338ad7561df17a76a006cbffc323c5538ef39757910a59a71717196143c3` | blocked: HTTP 403 page served to headless Chromium |
| Linear | https://linear.app/docs/conceptual-model | 1440x900 @1x | `ev_39005158ab329f69b5697b8709068fd20a7a72344ef695016ae556d5619bf1d5` | captured |
| Linear | https://linear.app/docs/conceptual-model | 390x844 @2x | `ev_61255aafc19cde68d56ff35f0f9c41afcd636003deeb86aac69aad54f19de575` | captured |
| Material Design 3 | https://m3.material.io/ | 1440x900 @1x | `ev_3f3a87a643343806c36195eb6fe1752712fe468202ea216cee8091994de25be0` | captured |
| Material Design 3 | https://m3.material.io/ | 390x844 @2x | `ev_74e3f66dba1ab90a6daf2a2cd39f56a49c8d9d0b6b51fba1425459679dcf0f9a` | captured |
| Apple HIG | https://developer.apple.com/design/human-interface-guidelines/ | 1440x900 @1x | `ev_5bb5cf60e877f823418333012b648996eab5785be0d04f3aac305fdd72ef6e45` | captured |
| Apple HIG | https://developer.apple.com/design/human-interface-guidelines/ | 390x844 @2x | `ev_e914f03f8b11efac4d796518c35eea37a0cb485a2f03a1a3b5d311ad9e879045` | captured |
| Docusign | https://www.docusign.com/products/electronic-signature | 1440x900 @1x | `ev_8a94cc1ec4f08a8507527f48cef5f3042b96566dec83683e6b043ec7112d10c9` | captured |
| Docusign | https://www.docusign.com/products/electronic-signature | 390x844 @2x | `ev_3a1a38cf7bb0828f64e865bb584e2a04ed950e517e92cfbbfb091dbf3f2ace66` | captured |
| Stripe Apps design | https://docs.stripe.com/stripe-apps/design | 1440x900 @1x | `ev_d556e42049f8de32f3a930925f25a3ec038b4d4d3aa17707d5111277b75e1afa` | captured |
| Stripe Apps design | https://docs.stripe.com/stripe-apps/design | 390x844 @2x | `ev_dcb7c1b6b03d470aabbe74d61501ae9370b447fd10ee584074f93576602f1e68` | captured |
| Cloudflare | https://www.cloudflare.com/ | 1440x900 @1x | `ev_46ca72c6649e5fc106d7c9a5fac946e5469770d738a3b919d075ee5b924af0ad` | captured |
| Cloudflare | https://www.cloudflare.com/ | 390x844 @2x | `ev_2a1cf8272312ca664a2029203e766465c4cb610a00c73851ece19a1c704bf47c` | captured |
| Alibaba | https://www.alibaba.com/ | 1440x900 @1x | `ev_03d1698395c338cdd78e1fc53ad805c9f276288984b371354687ff02b0402b43` | partial: site served a slider verification challenge; not bypassed; only structure behind the overlay recorded |
| Alibaba | https://www.alibaba.com/ | 390x844 @2x | `ev_70c285a0d409ff873a913074b6e8c86e5ffc8fbdbf544a90a5ef30222bf57132` | partial: site served a slider verification challenge; not bypassed; only structure behind the overlay recorded |
| Stripe | https://stripe.com/pricing | 1440x900 @1x | `ev_3a77e7e0cfce173fe56410118c29713a49125405be1d2f0a83d986120e5f8633` | captured |
| Stripe | https://stripe.com/pricing | 390x844 @2x | `ev_93e6e21d9ab2a995ef21bf5527005a6c00101d16f031a6a46825be61479fe33f` | captured |
| Shopify | https://www.shopify.com/pricing | 1440x900 @1x | `ev_e99da72f758644327dfc505ee41305abd945b2934dee4ec9b159f4b3cc6b72c5` | captured |
| Shopify | https://www.shopify.com/pricing | 390x844 @2x | `ev_b8b71a6c123a5354156d39e1320e0434efd8c82a1b8dbd3fa305b508af69b10e` | captured |
| Linear | https://linear.app/pricing | 1440x900 @1x | `ev_a1165a2dc1b4c81002885a461bd74f449db5fca1d7df07b9f62567ab54d2fb31` | captured |
| Linear | https://linear.app/pricing | 390x844 @2x | `ev_33df5f00cd638ea26ddd1d25e0a6dbc94551b0420d6a0e15cc2eaa7c2aa00b01` | captured |
| Stripe (setup probe, pre-existing) | https://stripe.com/ | 1440x900 @1x | `ev_1904c1523ed882c965f3687fb7802a2fb6cb3102450f61a9dc9e856a1da316a1` | captured (install verification run, not used for findings) |

## 5. Next steps (PLANNED, owner decision)

- Fold the per-surface component allowlist into [components.md](../components.md).
- Add the Deals and agreement state vocabulary to [states.md](../states.md) once the server state model is confirmed.
- Add the Admin scoped-role and audit-log filter patterns to [operational-interfaces.md](../operational-interfaces.md).
- Test the principles above with real Quincestone users before treating any of them as validated.
