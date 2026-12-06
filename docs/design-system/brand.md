# Brand: symbol, wordmark and lockups

Status: **PLANNED**. Geometry comes from the Set Stone refinement ([refinement README](../brand/identity-proposal/refinement/README.md)) of the identity proposed in [PR #171](../brand/identity-proposal/README.md). This document covers how the design system consumes it. Board: [11-logo](boards/11-logo.png).

The #171 Cornerstone Q (a ring with a cut, projecting lower-right corner) is kept in `docs/brand/identity-proposal/assets` for comparison only. The library no longer draws it.

## Symbol

The Set Stone is a ring with a square stone inlaid across its lower-right quarter, held by an axis-aligned mortar joint. The outline stays a circle. The library draws it from generated path data (`engineering/packages/ui/src/brand/paths.ts`, produced by `source/gen_brand.py` from `refinement/source/refined.py`), never from raster files.

| Drawing | Used at | Joint | Why |
| --- | --- | --- | --- |
| Master | 32 px rendered size and above | 2u (40 of 800 units) | Precise joint at display sizes |
| Micro | 20 to 31 px | 3u | Keeps the joint open after pixel snapping |
| 16 px drawing | below 20 px | 1 px on a 16 x 16 grid | Joints land on whole pixels at 16, 32 and 48 |

`QuincestoneSymbol` switches drawings automatically and records the choice in `data-variant` (`px16`, `micro`, `master`). The 16 px drawing uses its own `0 0 1000 1000` viewBox, so it renders about 9% smaller than the master at the same box size; that margin is part of the pixel-grid design.

Small-size evidence (`verification/verification.md`, symbol joint section): at the drawing the library selects, the stone stays a separate ink region from the ring at 16 to 48 px on DPR 1 and 2. The refinement screening adds grey edge share and a blur test; the 16 px drawing measures 0.26 grey edge share at 16 px DPR 1 against 0.41 for the #171 micro drawing.

## Colour of the mark

Colour is applied through `--qs-symbol` and `--qs-symbol-accent`, so themes recolour the mark without new assets. `accent` colours the stone only.

| Theme | Ring | Stone |
| --- | --- | --- |
| Light | Forest `#146B5A` | Forest (no separate accent) |
| Dark | Chalk `#F5F2E9` (stone-50) | Quince `#D9AA47` |

Quince is permitted only on Charcoal `#18221E` or Deep Forest `#10231D` (7.61:1 and 7.65:1). Computed contrast (`verification/contrast.md`):

- Quince on Forest is 2.98:1, below the 3:1 non-text minimum. **The Forest and Quince colourway proposed in #171 is SUPERSEDED.** The Forest icon keeps a Chalk or White symbol.
- Quince on Chalk is 1.92:1 and is prohibited.

## Wordmark and lockups

The wordmark is the custom monoline lettering from #171 (no font dependency), with a Q that repeats the inlaid stone. `QuincestoneLockup` combines symbol and wordmark with an optional app descriptor:

| `app` | Descriptor |
| --- | --- |
| `corporate` | Quincestone |
| `shop` | Quincestone Shop |
| `account` | Quincestone Account |
| `business-os` | Quincestone Business OS |
| `deals` | Quincestone Deals |
| `admin` | Quincestone Admin |

Rules:

- One lockup per surface header. The app descriptor is text in the UI type, not a new logo.
- Below 400 px viewport width the header lockup shrinks to 20 px symbol height.
- Clear space and minimum sizes follow #171: 10u (the ring weight) on every side; horizontal lockup at least 120 px wide, stacked 72 px, wordmark alone 72 px.
- Never recolour the wordmark with a status colour, gradient or image fill. Never rebuild it from a font.

## Capability marks for Core and Edge

Quincestone Core and Edge are capabilities, not apps. They never get a lockup or an app shell. `CapabilityMark` renders a small label (icon plus "Core" or "Edge") where a surface needs to credit the capability, for example "Recommended by Edge" beside a suggestion. Edge recommends and routes; the mark must never sit on a control that performs a consequential action.

## Misuse

Do not: place Quince on Forest or Chalk; stretch, rotate or outline the symbol; use the master drawing below 32 px or the micro drawing below 20 px; add effects; combine the symbol with another company mark inside one container; use "Cornerstone Q" or "Set Stone" as a public name (see [trademark.md](trademark.md)).
