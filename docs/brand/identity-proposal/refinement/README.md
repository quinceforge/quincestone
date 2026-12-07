# QVS 4 refinement: the Set Stone

**Status: PLANNED. Review only.** This refines the Cornerstone Q proposed above in this directory. It changes no production asset, component or application. The #171 Cornerstone Q assets stay in `../assets` unchanged so the two can be compared.

## Contents

| Path | What it holds |
| --- | --- |
| `boards/` | R1 comparison at screen sizes, R2 construction, R3 favicon in a browser tab strip, R4 colourways |
| `assets/symbol/` | Set Stone master and micro in seven colourways, plus the 16 px drawing |
| `assets/favicon/` | `favicon.svg` (16 px drawing, light and dark), `favicon.ico` (16, 32, 48), PNG 16 to 64, Apple touch icon |
| `assets/app-icon/` | 1024 px icons: Forest, Chalk, Charcoal with Quince, Deep Forest with Quince |
| `assets/wordmark/`, `assets/lockup/` | Wordmark with the Set Stone Q, horizontal lockups |
| `verification/` | Optical and resemblance screening, Markdown and JSON |
| `source/` | `refined.py` (geometry and assets), `screen.py` (screening, ICO), `boards.py` (boards) |
| `trademark-clearance-register.md` | What a professional search must cover, with a status column |

## Why refine

Review of #171 raised three problems:

1. **Originality.** A ring whose lower-right quarter projects into a corner reads as a speech bubble or a map pin. Screening (below) confirmed it: the #171 silhouette overlaps a generic speech-bubble ring at 0.926, and its distinguishing feature overlaps the favicons of Quora (0.756) and Quip (0.736).
2. **16 px.** At 16 device pixels the #171 master's cut fills in after a light blur (one part instead of two), and 41% of the micro drawing's inked pixels are grey edge pixels.
3. **Forest and Quince.** Quince on Forest measures 2.98:1, below the 3:1 minimum for graphical objects (WCAG 1.4.11). The separated stone does not hold apart from the ring.

## The Set Stone

A square stone is set into the ring across its lower-right quarter and held by a mortar joint ([board R2](boards/r2-construction.png)). The ring reads as the letter; the inlaid stone makes it a Q and names the company. The outline stays a circle, so nothing reaches into the corner of the bounding square, which is where the bubble and pin readings came from.

| Part | Master (32 px and up, print) | Micro (20 to 31 px) | 16 px drawing (below 20 px) |
| --- | --- | --- | --- |
| Grid | u = 20 on a 1000 artboard | same | 16 x 16, 1 px = 62.5 units |
| Ring | outer 20u, counter 10.5u | same | outer 7.25 px, counter 3.25 px |
| Stone | 12u square on the 45 degree axis; outer corner exactly on the outer circle (centre (20 - 6 * sqrt 2)u, about 11.51u, from the ring centre) | same | 5 px square at x and y 9 to 14 |
| Joint | 2u, horizontal and vertical only | 3u | 1 px, on whole pixels |

The 16 px drawing keeps the stone a whole-pixel square, so its corner reaches about 1.2 px past the curve. That is deliberate: at 16 px a crisp square reads better than a corner that is exactly on a curve but grey.

The wordmark's Q repeats the idea: a small square stone inlaid across the stroke at lower right with a 26-unit joint. The Q-u pair loses the negative kern #171 used.

### Choosing a drawing by size

| Rendered size | Drawing | File |
| --- | --- | --- |
| Below 20 px (and the 32 and 48 px favicon entries, exact multiples of the 16 px grid) | 16 px drawing | `favicon.svg`, `favicon-16/32/48.png`, `favicon.ico` |
| 20 to 31 px | micro | `quincestone-symbol-micro-*.svg`, `favicon-24.png` |
| 32 px and up | master | `quincestone-symbol-*.svg`, `favicon-64.png`, app icons |

```html
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
```

`favicon.svg` fills Forest `#146B5A`, and Mint `#83CBB2` under `prefers-color-scheme: dark` (8.55:1 against a `#202124` tab strip).

## Screening results

All numbers are computed by `source/screen.py` and are reproducible. They are a design screen, not legal clearance and not user research.

### Optical ([verification/optical.md](verification/optical.md), [board R1](boards/r1-comparison.png))

| Drawing at its intended size | Grey edge share | Parts after squint |
| --- | ---: | ---: |
| #171 master at 16 px, DPR 1 | 0.40 | 1 |
| #171 micro at 16 px, DPR 1 | 0.41 | 2 |
| Set Stone 16 px drawing at 16 px, DPR 1 | **0.26** | **2** |
| Set Stone 16 px drawing at 16 px, DPR 2 | **0.14** | 2 |
| Set Stone micro at 20 and 24 px | 0.30, 0.34 | 2 |
| Set Stone master at 32 px | 0.26 | 2 |

The Set Stone master is not usable below 24 px: at 16 and 20 px its joint closes (one part at 50% coverage). That is why the micro and 16 px drawings exist and why the size table above is a rule, not advice.

### Resemblance ([verification/resemblance.md](verification/resemblance.md))

Silhouette overlap compares whole filled shapes. Feature overlap compares only the ink outside the circle inscribed in the mark's bounding square: the part that turns a ring into a Q.

| Reference | Feature #171 | Feature Set Stone |
| --- | ---: | ---: |
| Quora favicon | 0.756 | 0.566 |
| Quip favicon | 0.736 | 0.335 |
| Speech-bubble ring (archetype) | 0.646 | 0.549 |
| Ring with diagonal tail, generic Q (archetype) | 0.499 | 0.670 |
| Cornerstone OnDemand (csod.com) favicon | 0.313 | **0.660** |
| Quizlet favicon | 0.426 | 0.175 |
| **Highest** | **0.756** (Quora) | **0.670** (generic Q) |

What this says, without upgrading it:

- The speech-bubble, Quip and Quora readings drop clearly. The highest feature overlap is now with a generic Q archetype rather than a named company's mark.
- Overlap with Cornerstone OnDemand's favicon **rises** from 0.313 to 0.660. Cornerstone OnDemand is also the medium name risk for "Cornerstone". The clearance search must include it, and "Cornerstone Q" must stay an internal working name.
- A first Set Stone variant, with the stone flush in the corner of the bounding square, made feature overlap worse (speech bubble 0.692, Quip 0.783, Quora 0.800). It was dropped. The inlaid geometry here is the result of that screening.
- Seventeen third-party favicons were screened. That is a sample, not a register search. Favicons were read locally for the screen and are not stored in this repository.

## Colour ([board R4](boards/r4-colourways.png))

| Colourway | Use | Contrast |
| --- | --- | --- |
| Forest on Chalk or White | Primary | 5.72:1 on Chalk, 6.40:1 on White |
| Charcoal, Black or White, one colour | One-colour reproduction | |
| Chalk on Forest | App icon field | 5.72:1 |
| Chalk ring, Quince stone on Charcoal | Expressive accent | stone 7.61:1 to field |
| Chalk ring, Quince stone on Deep Forest | Expressive accent | stone 7.65:1 to field |
| Forest ring, Quince stone | **SUPERSEDED** | stone 2.98:1 to ring |

Quince is never a full-symbol colour and is never used next to Forest in the mark.

### SUPERSEDED #171 assets

These remain in `../assets` for comparison only and must not be used or migrated:

- `assets/symbol/quincestone-symbol-forest-quince.svg`
- `assets/symbol/quincestone-symbol-micro-forest-quince.svg`
- `assets/png/symbol/quincestone-symbol-forest-quince-{256,512,1024}.png`
- `assets/app-icon/ios/quincestone-app-icon-forest-quince-1024.{svg,png}`

## Favicon in browser chrome ([board R3](boards/r3-favicon-tabs.png))

A mock tab strip rendered by Chromium at 16 CSS px, DPR 1 and 2, light and dark. It is a rendering proxy.

Real headed Chromium 149 and Firefox 161 tab strips, light and dark, are now captured and measured in [verification/tab-strip](verification/tab-strip/README.md). The 16 px drawing holds (two parts, grey edge share 0.19 to 0.24 at DPR 1). The captures also found a markup defect: an ICO that declares `16x16` makes Chromium skip the SVG and its dark fill (Forest on a dark tab at 1.72:1). The snippet above now declares the ICO as `32x32`. Safari, Edge, pinned tabs, bookmarks bars and the Windows taskbar remain **BLOCKED** in the sandbox, with manual scripts in that README.

## Not done

- Professional trademark clearance: PLANNED, see [trademark-clearance-register.md](trademark-clearance-register.md).
- Recognition testing with people: PLANNED. The #171 weighted scores remain design judgement.
- Product lockups, stacked lockups, social avatars and iOS dark and tinted icons in the Set Stone: PLANNED once the symbol is approved. Only the horizontal lockup is drawn here.
- Production migration: unchanged from the #171 plan, and only after approval and clearance.

## Rebuild

From `source/`, with `node_modules` for the #171 renderer available in `../../source`:

```sh
python3 refined.py
node ../../source/render.mjs --batch ../build/jobs.json
THIRD_PARTY_MARKS=/path/to/favicons python3 screen.py   # favicons are not in the repository
INTER_TTF=/path/to/Inter-Regular.ttf python3 boards.py
node ../../source/render.mjs ../build/boards/tabs.html ../build/boards/tabs@1.png 720 1
node ../../source/render.mjs ../build/boards/tabs.html ../build/boards/tabs@2.png 720 2
for f in ../build/boards/r*.html; do node ../../source/render.mjs "$f" ../boards/$(basename "$f" .html).png 1440 2; done
```

`build/` is scratch and is not committed.
