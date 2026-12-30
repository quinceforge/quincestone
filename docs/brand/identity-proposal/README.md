# Quincestone identity proposal: the Cornerstone Q

**Status: PLANNED. Review only.** This directory is a proposal for approval. It does not change any production asset, component, application or design-system rule. The existing marks in `apps/web/public`, `apps/shop/public` and `packages/ui/src/brand-signature.tsx` stay authoritative until this proposal is approved and a separate migration PR lands. `docs/03_DESIGN_SYSTEM.md` continues to govern production use.

> **Refinement (QVS 4):** the symbol is refined into the **Set Stone** in [`refinement/`](refinement/README.md): a square stone inlaid in the ring instead of a projecting cut corner, a dedicated 16 px drawing, and a clearance register. The Forest and Quince colourway below is **SUPERSEDED** (2.98:1 between the inks). The Cornerstone Q assets in `assets/` are kept unchanged for comparison.

## Contents

| Path | What it holds |
| --- | --- |
| `boards/` | Eleven presentation boards (PNG, 1440 px wide at 2x): audit, exploration, shortlist, master, construction, app icon, home screen, ecosystem, digital, physical, misuse |
| `concepts/` | The seven exploration symbols as SVG |
| `assets/` | The full proposed asset family (161 files): master, symbol, wordmark, lockups, product lockups, app icons, favicons, social |
| `source/` | The generator scripts that build every asset and board from code |

## 1. Audit

The repository on `main` carries four inconsistent marks and no master ([board 01](boards/01-audit.png)):

| Asset | Finding |
| --- | --- |
| `apps/web/public/quincestone-symbol.svg`, `favicon.svg` | Hexagon outline with three teal bars. Generic badge geometry; the bars read as a menu icon at small sizes. |
| `apps/web/public/quincestone-mark.svg`, `apps/shop/public/quincestone-mark.svg` | Navy and gold Q ring with a detached tail. Legible, but a default circle-plus-line construction in colours outside the Forest palette. |
| `apps/web/public/quincestone-logo.svg` | Hexagon badge plus live, widely tracked text. The wordmark is typed, not drawn, so it renders differently per machine. |
| `packages/ui/src/brand-signature.tsx` (`QuincestoneQMark`, `QuincestoneWordmark`) | A fourth Q, drawn differently again, used by `apps/web` `Layout.tsx` and `CorporateFooter.tsx`. |

Three colour systems and one typed wordmark currently represent one company. None of the marks has a protected construction.

## 2. Principles

Drawn from durable institutional identities rather than copied from any of them:

1. **One idea, one silhouette.** The symbol must survive as a single flat shape: one colour, embossed, laser cut, at 16 px.
2. **Meaning through construction, not illustration.** The operating idea (Intent, Decision, Action, Outcome, and "Intent into outcomes.") lives in the geometry, not in added pictograms.
3. **System over variants.** One symbol and one wordmark serve every product. Products are named, not re-branded.
4. **The icon is a primary asset.** App and favicon behaviour is designed in from the start, not adapted afterwards.
5. **Rebuildable.** Every dimension is a whole multiple of one module, so the mark can be redrawn exactly from its spec.

## 3. Exploration

Seven original directions were drawn on a 1000-unit grid with boolean geometry and tested at 32 px and 16 px ([board 02](boards/02-concepts.png), SVGs in `concepts/`).

| # | Direction | Outcome | Reason |
| --- | --- | --- | --- |
| 1 | Sculpted Q / Keel | Evolved | Strongest silhouette, but alone it reads as a speech bubble or map pin. Its outline became the base of the Cornerstone Q. |
| 2 | Quince Stone | Rejected | The spur reads as a magnifying-glass handle. |
| 3 | Intelligent Q / Open Orbit | Shortlisted | Clear and elegant; tail-through-bowl Qs are common. |
| 4 | Connected Form | Rejected | Reads as a sync or refresh icon. |
| 5 | Precision Mark | Rejected | Reads as a stop sign or hex nut. |
| 6 | Cornerstone Q | **Recommended** | A ring set into a cornerstone, separated by one decisive cut. The cut is the Q tail. |
| 7 | Operating Q | Shortlisted | Four stones for the four stages. Strong meaning, but a crosshair or lifebuoy reading, and the gaps fill in below 24 px. |

## 4. Shortlist and evaluation

Three candidates were refined and scored against a weighted framework ([board 03](boards/03-shortlist.png)).

| Criterion | Weight | Cornerstone Q | Open Orbit | Operating Q |
| --- | ---: | ---: | ---: | ---: |
| Originality and distinctiveness | 20% | 8 | 6 | 8 |
| Memorability and silhouette | 20% | 9 | 7 | 7 |
| Global brand authority | 15% | 9 | 8 | 6 |
| App icon effectiveness | 15% | 9 | 7 | 6 |
| Smoothness and optical refinement | 10% | 9 | 9 | 7 |
| Ecosystem adaptability | 10% | 9 | 8 | 8 |
| Small-size legibility | 5% | 8 | 7 | 5 |
| Production simplicity | 5% | 9 | 10 | 7 |
| **Weighted score / 10** | 100% | **8.75** | **7.40** | **6.90** |

Scores are a design judgement, not user research. They should be validated with recognition testing before final approval.

## 5. Recommendation: the Cornerstone Q

A perfect ring, three quarters round and one quarter squared into a cornerstone, with a single straight cut separating that corner ([board 04](boards/04-master.png)).

- **Q** without drawing a tail: the cut is the tail.
- **Stone**: the squared quarter is a literal cornerstone, the foundation the rest rests on.
- **Intent into outcomes**: the round, open form (intent) resolves into a squared, settled corner (outcome) through one decisive action (the cut).
- **Icon-native**: the silhouette fills an exact square, so it frames precisely in every platform container and keeps its identity at 16 px.

### Construction

Module `u = 20` on a 1000-unit artboard ([board 05](boards/05-construction.png), editable master at `assets/master/quincestone-symbol-master.svg` with a hidden `construction` layer).

| Element | Specification |
| --- | --- |
| Outer ring | R = 20u, centre (500, 500) |
| Counter | r = 10u, concentric; ring weight = 10u |
| Cornerstone | Lower-right quadrant squared to the 40u bounding square (100 to 900) |
| Keel corner | 1.5u radius; all other corners sharp |
| Cut | Perpendicular to the 45-degree axis, 2u wide |
| Separated cornerstone | Right isosceles triangle, 12u legs |
| Optical centre | Mass centroid sits about 0.8u down-right; containers shift the symbol 0.5u up-left (`OPT = (-10, -10)`) |

### Micro symbol

Below 32 px rendered symbol height, use the micro drawing: the cut widens to 3.5u and the tip legs to 13u so the cut survives pixel snapping. The master drawing is used from 32 px up.

### Clear space and minimum sizes

Clear space is 10u (the ring weight) on every side of the symbol and of every lockup.

| Asset | Digital minimum | Print minimum |
| --- | --- | --- |
| Symbol (master, 2u cut) | 32 px | 8 mm |
| Symbol (micro, 3.5u cut) | 16 to 31 px | 4 to 8 mm |
| Horizontal lockup | 120 px wide | 30 mm wide |
| Stacked lockup | 72 px wide | 20 mm wide |
| Wordmark alone | 72 px wide | 18 mm wide |

## 6. Wordmark and lockups

The wordmark is custom monoline lettering in title case, drawn as outlines (no font dependency): stroke weight 84, x-height 500, cap height 700, overshoot 10. The capital Q repeats the cornerstone cut. An all-caps version was explored and rejected as too wide for headers.

- **Horizontal lockup**: symbol height = 1.3 x cap height; gap = 10u.
- **Stacked lockup**: symbol height = 2.2 x cap height, centred over the wordmark.
- **Product lockups** ([board 08](boards/08-ecosystem.png)): symbol, wordmark, then a descriptor in outlined Inter Regular (OFL) with cap height at 82% of the wordmark x-height. Drawn for Shop, Account, Business OS, Deals, Admin, Core and Edge. No product colours and no product sub-symbols.

## 7. Colour

| Token | Hex | Role |
| --- | --- | --- |
| Forest | `#146B5A` | Primary symbol colour; primary app icon field |
| Charcoal | `#18221E` | Wordmark on light; dark surfaces |
| Chalk | `#F5F2E9` | Light surfaces; symbol on dark |
| White | `#FFFFFF` | Light surfaces |
| Mineral | `#DFE8E1` | Quiet backgrounds |
| Deep Forest | `#10231D` | Dark surfaces, Business OS shell |
| Quince | `#D9AA47` | Accent: the separated cornerstone only, in expressive uses |
| Mint | `#83CBB2` | Symbol on dark in UI, dark-mode favicon |

Default pairings: Forest symbol with Charcoal wordmark on Chalk or White; Chalk on Charcoal or Deep Forest; single-colour Black or White for one-colour reproduction. Quince is never a full-symbol colour.

**SUPERSEDED:** the Forest symbol with a Quince cornerstone (`*-forest-quince*` in `assets/symbol`, `assets/png/symbol` and `assets/app-icon/ios`). Quince on Forest measures 2.98:1, below the 3:1 minimum for graphical objects. Quince stays an accent only on Charcoal or Deep Forest. See [refinement](refinement/README.md#colour-board-r4).

## 8. Misuse

See [board 11](boards/11-misuse.png). Do not stretch, rotate, recolour outside the palette, add gradients, shadows or bevels, outline the symbol, drop the cut at 32 px and up, enclose the symbol in another shape, rearrange the lockup, place it on low-contrast colour, retype the wordmark, crowd the clear space, or create product sub-symbols.

## 9. Trademark and similarity flags

This proposal has **not** had a trademark search. Before approval, a professional clearance search should cover at least:

1. **Quartr** (highest priority). Its 2026 mark is a square outline with a round core and one corner dissolving into a curve ([announcement](https://quartr.com/newsroom/news/introducing-a-new-face-of-quartr)). Same geometric family as the Cornerstone Q: circle and square combined with one distinctive corner. Assess side by side at icon size.
2. **Speech-bubble and map-pin outlines.** The Sculpted Q silhouette without its cut reads this way. The cut is therefore mandatory at 32 px and up, and the uncut silhouette is restricted to embossing and debossing.
3. **Qonto and Quizlet.** Q-with-tail family; relevant mainly to the Open Orbit alternative.
4. **Q-Park.** Q-in-a-square conventions in mobility and parking.

## 10. Platform icon specifications

[Board 06](boards/06-app-icons.png) and [board 07](boards/07-home-screen.png). Every export is fitted by the keel corner, the farthest point from centre, not by the bounding box.

| Platform | Files | Spec |
| --- | --- | --- |
| iOS / iPadOS | `assets/app-icon/ios/` | 1024 px full-bleed square (the system applies the mask). Forest primary plus Forest-Quince (SUPERSEDED), Charcoal, Deep Forest, Chalk, mono black and white. iOS 18 `dark` (transparent field, Chalk symbol, Quince cornerstone) and `tinted` (white symbol on black, which the system tints) variants. |
| Android adaptive | `assets/app-icon/android/` | 108 dp layers exported at 432 px: `ic_launcher_foreground`, `ic_launcher_background`, `ic_launcher_monochrome` (themed icons). Symbol inside the 66 dp safe zone. Round legacy mipmaps mdpi to xxxhdpi. Play Store 512 px. |
| PWA | `assets/app-icon/pwa/` | `any` and `maskable` at 192 and 512 px; maskable keeps the symbol inside the 40% safe radius. `manifest.icons.json` is a ready `icons` array (paths assume a future `/brand/` public directory). |
| Desktop | `assets/app-icon/desktop/` | Squircle 48 to 1024 px. 16, 24 and 32 px use a full-bleed rounded square with the micro symbol at about 68% of the canvas. |
| Favicon | `assets/favicon/` | `favicon.svg` (micro drawing; Forest, Mint under `prefers-color-scheme: dark`), `favicon.ico` (16, 32, 48), PNG 16 to 64, `apple-touch-icon.png` 180 px. |
| Social | `assets/social/` | Circle-safe avatars (Forest, Charcoal with Quince, Chalk) at 400 and 800 px; Open Graph 1200 x 630. |

### Asset naming

`quincestone-{asset}-{variant}-{theme}-{size}.{ext}`, omitting segments that do not apply. Examples: `quincestone-symbol-micro-forest.svg`, `quincestone-lockup-horizontal-dark-1200.png`, `quincestone-app-icon-forest-1024.svg`, `quincestone-business-os-stacked-light.svg`. Files whose names are fixed by a platform (`ic_launcher_*`, `favicon.ico`, `apple-touch-icon.png`) keep the platform convention.

## 11. Logo component engineering spec (future)

No workspace package is created by this proposal: repository rules require shared packages to have real consumers. After approval, the migration PR would add `packages/brand` with these public exports:

```ts
// packages/brand/src/index.ts (proposed)
export function QuincestoneSymbol(props: {
  size: number;               // rendered height in px; below 32 the micro drawing is used automatically
  accent?: "none" | "quince"; // colours the separated cornerstone only
  title?: string;             // accessible name; omit with aria-hidden when decorative
}): JSX.Element;

export function QuincestoneWordmark(props: { height: number; title?: string }): JSX.Element;

export function QuincestoneLockup(props: {
  layout?: "horizontal" | "stacked";
  product?: "Shop" | "Account" | "Business OS" | "Deals" | "Admin" | "Core" | "Edge";
  height: number;
  title?: string;
}): JSX.Element;
```

- Paths are inlined outlines from `assets/`; fills use `currentColor` so the theme sets colour through CSS. The symbol accepts a second CSS variable for the Quince accent.
- Server-safe (no client hooks), so all apps can render it in server components.
- Each consuming app declares an explicit `workspace:*` dependency. Static files (favicons, manifest icons, Open Graph image) are copied into each app's `public/` at build time from the package, not duplicated by hand.

## 12. Migration plan (after approval only)

1. Clearance: complete the trademark search above and record the result.
2. Add `packages/brand` per section 11, with the web and shop apps as first consumers.
3. Replace `packages/ui/src/brand-signature.tsx` usages in `apps/web` (`Layout.tsx`, `CorporateFooter.tsx`) and the `/quincestone-mark.svg` reference in `apps/shop/src/components/ShopLayout.tsx`.
4. Replace favicons, touch icons and manifest icons in each `apps/*/public`. Retire the hexagon and navy-gold marks.
5. Update `docs/03_DESIGN_SYSTEM.md` to point at the new assets and rules.
6. Verify each app's preview SHA, required CI and production domain separately, per `docs/12_RELEASE_PROCESS.md`.

## 13. Reproducing the assets

The scripts in `source/` generate everything deterministically.

- Python 3.12 with `skia-pathops`, `fonttools` and `pillow`.
- Node with `@resvg/resvg-js` (SVG to PNG) and `playwright@1.61.1` (board HTML to PNG).
- Inter Regular, Medium and SemiBold static TTFs (OFL). Point `INTER_FONT_PATTERN` at them, for example `/path/Inter-{}.ttf`.

Copy `source/` to a scratch directory, then run `python3 build.py` (writes `dist/`) and `python3 boards.py` (writes `boards/`). `QUINCESTONE_REPO` points the audit board at a checkout of this repository.
