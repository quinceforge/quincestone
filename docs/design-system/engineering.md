# Engineering architecture

Status: **IMPLEMENTED** behind the `QS_BRAND=qvs4` build flag on the integration candidate branch (`owenshenry/qvs4-integration-candidate`). Default builds remain QVS 3 and production authority. Nothing is **DEPLOYED**. The Set Stone stays pending professional trademark clearance and owner approval, so QVS 4 must not become the default.

## Integration candidate status

| Step | Status | Evidence |
| --- | --- | --- |
| 1. Declare dependencies | **IMPLEMENTED** | All six apps declare `@quincestone/config` and `@quincestone/ui` as `workspace:*`; relative imports replaced; root `pnpm check` |
| 2. Token values | **IMPLEMENTED** behind the flag | `@quincestone/config/theme.css` resolves to `brand.css` (default) or `theme-qvs4.css` (`QS_BRAND=qvs4`) through build aliases, instead of editing `brand.css`. Admin renders `data-qs-theme="dark"` |
| 3. Fonts | **IMPLEMENTED** behind the flag | Copied to `/_qs/qvs4/fonts/` only under QVS 4; Latin Inter preloaded. See `packages/config/src/fonts/README.md` |
| 4. Set Stone marks and favicons | **IMPLEMENTED** behind the flag; default adoption **BLOCKED** on step 0 | Marks switched in every app shell under `brandEdition === "qvs4"`. Favicons **VERIFIED** in real Chromium 149 and Firefox 161 tab strips (`docs/brand/identity-proposal/refinement/verification/tab-strip/`). The ICO is declared `sizes="32x32"` so Chromium uses the SVG's dark fill. Retiring `QuincestoneWordmark`: **DEFERRED** until approval |
| 5. Shells | **PLANNED** | Apps keep their own shells; only marks, tokens and component CSS change under the flag. App-level `Icon` adoption is also **PLANNED** |
| 6. Shop editorial and taxonomy | **PLANNED** | Unchanged |
| 7. Corporate web editorial | **PLANNED** | Under QVS 4, `apps/web` `theme-color` and `site.webmanifest` are still QVS 3 |
| 8. Certification | Kitchen sink **VERIFIED** in a local run of the pinned Playwright container; app certification **PLANNED** | `packages/ui-verification` (Chromium, Firefox, WebKit) and the `design-system` workflow; see [testing.md](testing.md) |
| 9. Remove aliases | **PLANNED** | |
| Generator move (`source/tokens.py` to `packages/config/scripts/`) | **PLANNED** | Outputs are committed and marked generated |
| Default output unchanged | **VERIFIED** locally for `apps/web` (every non-map file byte-identical to the base branch build) and `apps/deals` (CSS rules identical); gated in CI by `scripts/brand-edition-check.mjs qvs3` | |

Known gaps under QVS 4: `apps/app` auth pages still set the text "QUINCESTONE"; Tooltip has no collision-aware placement; `apps/web` JavaScript grows from 363 KB to 400 KB because the lockup geometry ships inline (follow-up: load lockups as static SVG).

## Where things stand before this branch (inspected on `main` 6f76e84)

- `packages/config` exports `./brand` (`brand.ts`: names, URLs, operating idea) and `./brand.css` (QVS 3 tokens, dark-first, neon `#7DFF8A`, Geist named but never loaded).
- `packages/ui` exports `./primitives`, `./primitives.css`, `./empty-state` and `./brand-signature`. Its `primitives.tsx` already defines `Heading`, `Text`, `Label`, `Button`, `Input`, `Textarea`, `Surface`, `Status`, `Divider`.
- No app declares `@quincestone/config` or `@quincestone/ui` as a dependency. Every app imports by relative path, for example `import "../../../../packages/config/src/brand.css"` in each Next.js layout, and `apps/web` imports `QuincestoneWordmark` from `../../../../packages/ui/src/brand-signature`.
- No app sets `data-qs-theme`. No app loads a web font.

## Target package layout

```
packages/config/src/
  brand.ts                 unchanged: names, URLs, allowlists (authority for destinations)
  brand.css                becomes a one-line @import of tokens.css during migration, then removed
  tokens.css               generated, QVS 4 values with QVS 3 names
  tokens.ts                generated, typed constants
  quincestone.tokens.json  generated, W3C Design Tokens format for design tools
  fonts.css, fonts/        self-hosted Inter and JetBrains Mono subsets plus licences
packages/ui/src/
  index.ts                 public API
  primitives.tsx ... commerce.tsx, brand/, icons/, styles/components.css
```

Exports to add to `packages/config/package.json`: `./tokens.css`, `./tokens`, `./fonts.css`, `./tokens.json`. To `packages/ui/package.json`: `.` (index), `./styles.css`, plus the existing subpaths kept as re-exports until their consumers move.

The generator (`source/tokens.py`) moves to `packages/config/scripts/` and runs in CI with a check that the committed outputs match.

## Server and client boundaries

- Server-safe modules: `primitives` (except `Switch`), `commerce`, `brand`, `icons`. They hold no state and can render in React Server Components.
- Client modules carry `"use client"`: `switch`, `feedback`, `navigation`, `data`, `overlay`.
- No component reads credentials, environment variables, Supabase clients or authority. Components take data and render it; every consequential action is a callback the app wires to its own server boundary.
- `EcosystemSwitcher` takes `destinations` from `brand.ts`; it never builds URLs from input. Return-URL allowlisting stays in Account.

## Implementation sequence (proposed order)

Each step is its own focused PR with its own verification, recorded against the exact preview SHA, the merged `main` SHA and the production domain separately. Steps 1 to 4 are now implemented behind the flag on the integration candidate (table above). Steps 0 and 6 need owner decisions; the rest only need review.

0. **Owner decisions.** Approve the Set Stone symbol ([refinement](../brand/identity-proposal/refinement/README.md)) after professional clearance, confirm the Deals host ([hostnames-and-repository.md](hostnames-and-repository.md)), and choose a catalogue taxonomy option ([taxonomy proposal](catalogue/taxonomy-reconciliation.md)). Until then the steps below that depend on them stay BLOCKED.
1. **Declare dependencies.** Add `"@quincestone/config": "workspace:*"` and `"@quincestone/ui": "workspace:*"` to each app that uses them and replace relative imports with package imports. No visual change. Lockfile updated at the root only.
2. **Swap token values.** Replace the body of `brand.css` with QVS 4 `tokens.css`. Because all 144 QVS 3 names that apps reference still resolve (`verification/legacy-coverage.md`), this is a value swap. Visual change: light default, Forest accent. Apps that must stay dark set `data-qs-theme="dark"` on `html`; Admin does this permanently.
3. **Load fonts.** Import `fonts.css` and preload `InterVariable-latin.woff2` in each app root. This is new behaviour: today every app renders a system font. The editorial Corporate and Shop pages use Inter only; JetBrains Mono stays in operational surfaces (identifiers, logs, code).
4. **Set Stone brand assets.** Copy `paths.ts` and `logo.tsx` into `packages/ui/src/brand`. `Symbol` picks the 16 px drawing below 20 px, micro from 20 to 31 px and the master from 32 px, so call sites pass a size, never a drawing. Replace each app's favicon set with the refinement `assets/favicon` files (`favicon.ico` with 16, 32 and 48 entries but declared `sizes="32x32"`, `favicon.svg` with a dark-scheme Mint fill, Apple touch icon). Retire `QuincestoneWordmark` from `brand-signature` and the Forest and Quince pairing (SUPERSEDED, 2.98:1). Depends on step 0.
5. **Shells.** Adopt `SiteHeader`, `SiteFooter` and `AppShell`. `AppShell` renders `SkipLink` as its first child, so every operational surface gets a skip link without per-app wiring. Reconcile the existing `packages/ui` primitives: the QVS 4 versions keep the same names and are a superset, so existing call sites are checked one by one rather than replaced in bulk.
6. **Shop.** First taxonomy phase 0 only: the department and aisle mapping as one shared, pure TypeScript module, with no database change ([taxonomy proposal, phase 0](catalogue/taxonomy-reconciliation.md#phase-0-presentation-only-mapping-no-database-change)). Then the editorial home: the "From sample to shelf" section renders the launch checks from the server's own readiness evidence, never from static copy, and departments without published products render as "Soon". Taxonomy phases 1 to 4 touch the database and are BLOCKED until the owner signs their gates.
7. **Corporate web.** The editorial `apps/web` home. Conceptual art stays labelled "Conceptual image" until real photography with recorded rights replaces it ([imagery.md](imagery.md)).
8. **Certification.** Extend `scripts/certify-render.mjs` with the checks in `source/acceptance.mjs` (pixel-sampled contrast for axe "needs review" items, accessibility tree, throttled font timing, 10-width responsive sweep) so they run against built apps, not only these compositions ([testing.md](testing.md)).
9. **Remove aliases** listed in the compatibility block of `tokens.css` once no app references them.

## Constraints kept

- One root lockfile. The review harness dependencies in this directory are installed into a gitignored `node_modules` and are not product dependencies.
- No secrets, service-role keys or production data appear in any composition, board or test page.
- The design system never decides authorization, price, payment or publication state.
