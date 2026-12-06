# Quincestone Global Design System (QVS 4 proposal)

Status: **PLANNED**. This is a proposal for review. Nothing here is wired into an app, a package or production. The production authority remains QVS 3 in `packages/config/src/brand.css` until an owner approves a migration.

The system extends the identity proposed in [PR #171](../brand/identity-proposal/README.md), as refined into the Set Stone symbol ([refinement](../brand/identity-proposal/refinement/README.md)), into one design language for all six Quincestone surfaces: Corporate web, Shop, Account, Business OS, Deals and Admin. Quincestone Core and Edge are capabilities inside those surfaces, not separate apps, so they get capability marks rather than app shells.

## What is here

| Path | Contents | Status |
| --- | --- | --- |
| [`brand.md`](brand.md) | Symbol, wordmark, lockups, app names, capability marks, misuse | PLANNED |
| [`foundations.md`](foundations.md) | Colour, themes, typography and licensing, type scale, spacing, radius, sizing, grids, elevation | PLANNED |
| [`navigation.md`](navigation.md) | Information architecture and navigation per surface, ecosystem switching | PLANNED |
| [`iconography.md`](iconography.md) | Icon grid, stroke, set and usage | PLANNED |
| [`components.md`](components.md) | Component library inventory, anatomy and rules | PLANNED |
| [`forms-and-tables.md`](forms-and-tables.md) | Forms, validation, tables, filtering, density | PLANNED |
| [`operational-interfaces.md`](operational-interfaces.md) | Dashboards, Business OS, Deals, Admin authority cues | PLANNED |
| [`motion.md`](motion.md) | Durations, easing, reduced motion | PLANNED |
| [`imagery.md`](imagery.md) | Photography, product media, placeholders, illustration | PLANNED |
| [`states.md`](states.md) | Empty, loading, error, offline, permission and pending states | PLANNED |
| [`accessibility-i18n.md`](accessibility-i18n.md) | WCAG 2.2 AA rules, internationalisation, RTL, formatting | PLANNED |
| [`shop-architecture.md`](shop-architecture.md) | Five Shop departments mapped onto the current catalogue; launch checks | PLANNED, owner decision open |
| [`catalogue/`](catalogue/taxonomy-reconciliation.md) | Taxonomy reconciliation across #145, #155, #166, #167; Option A; draft SQL that aborts and rolls back | PLANNED; database phases BLOCKED |
| [`research/`](research/reference-study.md) | Reference study of 27 pages with 10 principles applied to the compositions | Research input |
| [`hostnames-and-repository.md`](hostnames-and-repository.md) | Deals hostname evidence and repository identity | Owner decision open |
| [`engineering.md`](engineering.md) | Package architecture, QVS 3 migration, server and client boundaries | PLANNED |
| [`testing.md`](testing.md) | Visual regression and certification plan | PLANNED |
| [`governance.md`](governance.md) | Ownership, change process, versioning, deprecation | PLANNED |
| [`evidence.md`](evidence.md) | What was computed, what is judgement, what is not verified | Evidence index |
| [`trademark.md`](trademark.md) | Preliminary search findings and Set Stone screening. Not legal clearance | Research input |
| `engineering/packages/config/src/` | `tokens.css`, `tokens.ts`, `quincestone.tokens.json` (DTCG), `fonts.css`, `fonts/` | IMPLEMENTED as proposal source, not CONNECTED |
| `engineering/packages/ui/src/` | React component library, icons, logo components, `styles/components.css` | IMPLEMENTED as proposal source, not CONNECTED |
| `compositions/` | 18 PNGs: six surfaces at desktop, tablet and mobile | Rendered from source |
| `boards/` | 12 review boards | Rendered from source |
| `verification/` | Computed contrast, QVS 3 coverage, overflow, axe, keyboard, focus, motion and font evidence; [acceptance](verification/acceptance.md) | Computed |
| `source/` | Generators, composition pages, boards, render and verification harness | Tooling |

The `engineering/` tree mirrors the paths the files would take in `packages/config` and `packages/ui`, so adoption is a reviewed copy rather than a rewrite. It is deliberately outside the pnpm workspace globs (`apps/*`, `packages/*`), so nothing builds, lints or ships it today.

## Compositions

Every composition uses labelled placeholder content under an "Illustrative content" strip: "Workspace A", "Full Name", "name@example.com", "Placeholder product A", "QSD-0000", "EUR 00.00". No product, customer, supplier, price, metric or transaction shown is real.

| Surface | Desktop 1440 | Tablet 834 | Mobile 390 (DPR 2) |
| --- | --- | --- | --- |
| Corporate web | [web-desktop](compositions/web-desktop.png) | [web-tablet](compositions/web-tablet.png) | [web-mobile](compositions/web-mobile.png) |
| Shop | [shop-desktop](compositions/shop-desktop.png) | [shop-tablet](compositions/shop-tablet.png) | [shop-mobile](compositions/shop-mobile.png) |
| Account | [account-desktop](compositions/account-desktop.png) | [account-tablet](compositions/account-tablet.png) | [account-mobile](compositions/account-mobile.png) |
| Business OS | [business-os-desktop](compositions/business-os-desktop.png) | [business-os-tablet](compositions/business-os-tablet.png) | [business-os-mobile](compositions/business-os-mobile.png) |
| Deals | [deals-desktop](compositions/deals-desktop.png) | [deals-tablet](compositions/deals-tablet.png) | [deals-mobile](compositions/deals-mobile.png) |
| Admin (dark) | [admin-desktop](compositions/admin-desktop.png) | [admin-tablet](compositions/admin-tablet.png) | [admin-mobile](compositions/admin-mobile.png) |

## Boards

| Board | Topic |
| --- | --- |
| [01](boards/01-colour.png) | Colour, ramps, semantic roles, contrast |
| [02](boards/02-typography.png) | Inter and JetBrains Mono, type scale, numerals |
| [03](boards/03-layout.png) | Spacing, radius, grids, breakpoints |
| [04](boards/04-components-light.png) | Components, light theme |
| [05](boards/05-components-dark.png) | Components, dark theme |
| [06](boards/06-icons.png) | Icon set |
| [07](boards/07-states.png) | States |
| [08](boards/08-navigation.png) | Navigation patterns per surface |
| [09](boards/09-shop-architecture.png) | Shop departments and taxonomy mapping |
| [10](boards/10-motion.png) | Motion tokens |
| [11](boards/11-logo.png) | Logo system and small-size cut |
| [12](boards/12-i18n.png) | RTL, pseudo-locale, Intl formatting |

## Regenerating

All outputs are generated. Edit the sources, never the outputs.

Requirements: Python 3.12 with `fonttools`; Node 24; and these packages installed into `docs/design-system/node_modules` (gitignored, deliberately not in the root lockfile because this is review tooling, not a product dependency): `react@18.3.1`, `react-dom@18.3.1`, `@types/react@18`, `@types/react-dom@18`, `esbuild@0.28`, `playwright@1.61.1`, `axe-core@4.14.1`, `@resvg/resvg-js@2.6`, `typescript@5.9`.

```sh
cd docs/design-system
python3 source/tokens.py              # tokens.css/ts/json, verification/contrast.*, verification/legacy-coverage.md
INTER_FONT_PATTERN=/path/Inter-{}.ttf python3 source/gen_brand.py   # ui/src/brand/paths.ts from the #171 source
node source/render.mjs [app ...]      # compositions/*.png
node source/render-boards.mjs [nn]    # boards/*.png
node source/verify.mjs                # verification/verification.{md,json}, reduced-motion.json (run after the boards)
node source/acceptance.mjs            # verification/acceptance.{md,json}
npx tsc -p tsconfig.json              # type-check the library, pages and boards
```

Scratch HTML and bundles go to `docs/design-system/.build/` (gitignored). `gen_brand.py` imports the geometry from `docs/brand/identity-proposal/source`, so it depends on #171 being present on the same branch, which it is because this branch is stacked on it.
