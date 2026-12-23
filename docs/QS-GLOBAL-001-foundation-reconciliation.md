# QS-GLOBAL-001.1 — Canonical foundation reconciliation

Status: SOURCE AUDIT / PROPOSED MIGRATION, NOT GLOBAL ACCEPTANCE
Repository: quinceforge/quincestone
Source inspected: PR #205, codex/account-retirement
Production: no changes authorized by this record

## Evidence and source authority

- Root pnpm 10.26.0 and Turborepo scripts: package.json, pnpm-workspace.yaml.
- Shared UI: packages/ui/src/primitives.tsx, primitives.css, brand-signature.tsx and brand-geometry.json.
- Canonical token source found: packages/config/src/brand.css. Do not create competing token files.
- Web imports canonical brand.css in apps/web/src/main.tsx, but apps/web/src/styles.css retains raw legacy hex colors and several historical stylesheet layers.
- Apps: web (Vite/React 18), shop/app/admin/deals (Next 16/React 19). Cross-version component verification is required.
- AGENTS.md and docs/00_COMPANY_ARCHITECTURE.md establish product boundaries and approval gates.
- The root README in main at cc0ba774 was overwritten by an image-upload README. Restore institutional content from parent 490afc78, retaining assets separately. Do this in a reviewed branch, not by silently modifying main.
- PR #205 remains a draft and its Corporate design changes must not imply global transaction acceptance.

## Brand conflict — explicit decision required before global application

The newest user mandate specifies:
Forest #146B5A; Charcoal #18221E; Chalk #F5F2E9; Pure White #FFFFFF; Mineral #DFE8E1; Deep Forest #10231D; Quince #D9AA47; Mint #83CBB2.

The current canonical brand.css explicitly marks QVS 3.0 as a canonical lock and includes the later approved absolute-black / titanium / platinum palette under [data-qs-palette="approved"]. It also uses #7DFF8A in default semantic accents.

These are competing brand decisions, not mere aliases. The new mandate supplies a desired palette, but cross-application migration must be explicitly accepted after preview, typography review, contrast checks and independent tests. Preserve existing logo geometry and fonts.

## Proposed token layering

1. Raw brand palette: the eight new colors in a separate *candidate* token layer; no global overrides yet.
2. Semantic roles: canvas, surface, raised, primary/secondary text, border, action, focus, success/warning/error.
3. Surface modes: Corporate editorial, Shop transactional, App Personal/Business, Deals, Admin, auth and communications.
4. Components consume semantic roles only; no hard-coded brand colors in new primitives.
5. Legacy aliases are migration adapters, not permanent authority.

## Existing font and geometry decisions

Geist/Inter/system sans are defined as --qs-font-sans; Geist Mono/IBM Plex Mono for technical labels. Keep these pending an evidence-backed typography proposal. Existing fluid type scales, spacing, radii, focus tokens and motion tokens are already present; prefer consolidating rather than adding duplicates.

## Dependency-ordered migration

G01: recover institutional README and audit CI.
G02: document palette conflict and preview candidate semantic tokens without changing production.
G03: audit existing shared primitives and create accessible component tests across React 18 and 19.
G04: Corporate marketing navigation and cinematic assets exact-source acceptance.
G05: Shop catalogue, variants, pricing, cart, checkout, order and payment contract preservation.
G06: App Personal/Business and Admin permissions, tenant isolation and authorization regression.
G07: Deals negotiation and approval boundary tests.
G08: auth, documentation and transactional communications.
G09: visual regression, WCAG 2.2 AA, responsive certification, performance and independent security proof.
G10: human-approved production release per application; no global big-bang merge.

## Explicit non-goals

Do not reactivate Blacksmith; preserve its earlier retirement decision. Do not change Stripe or Supabase production settings, live product publication, migrations or privileged authorization during this design audit. Do not infer runtime or security acceptance from UI source presence.

## Verdict

PARTIAL PASS: canonical token source and shared primitives located; global brand conflict identified. BLOCKED for cross-application palette rollout until approved design preview and independent acceptance. No production changes.
