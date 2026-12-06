# Brand: symbol, wordmark and lockups

Status: **PLANNED**. Geometry comes from the Cornerstone Q source in [PR #171](../brand/identity-proposal/README.md). This document covers how the design system consumes it. Board: [11-logo](boards/11-logo.png).

## Symbol

The Cornerstone Q is a squared Q with a cut lower-right corner and a separate tip. The library draws it from generated path data (`engineering/packages/ui/src/brand/paths.ts`, produced by `source/gen_brand.py`), never from raster files.

| Drawing | Used at | Cut gap (800-unit viewBox) | Why |
| --- | --- | --- | --- |
| Master | 32 px rendered height and above | 2u = 40 units | Reads as a precise cut at display sizes |
| Micro | below 32 px | 3.5u = 70 units | Keeps the cut open at small sizes |

`QuincestoneSymbol` switches drawings automatically (`size < 32`) and records the choice in `data-variant`.

Small-size evidence (`verification/verification.md`, symbol section): the selected drawing keeps a visible cut at 16 to 48 px at DPR 1 and 2. At 16 px DPR 1 the micro gap is 1.4 device pixels with minimum ink 0.38, which is visible but marginal. Recommendation: favicons and app chrome use the symbol at 20 px or larger on DPR 1 screens, or 16 px only where DPR 2 is expected. The master drawing at 24 px DPR 1 would fail (minimum ink 0.62), which is why the micro drawing exists.

## Colour of the mark

Colour is applied through `--qs-symbol` and `--qs-symbol-accent`, so themes recolour the mark without new assets.

| Theme | Body | Tip |
| --- | --- | --- |
| Light | Forest `#146B5A` | Forest (no separate accent) |
| Dark | Chalk `#F5F2E9` (stone-50) | Quince `#D9AA47` |

Quince is permitted only on Charcoal `#18221E` or Deep Forest `#10231D`. Computed contrast (`verification/contrast.md`):

- Quince on Forest is 2.98:1, below the 3:1 non-text minimum. **This retires the Forest background plus Quince tip app icon variant proposed in #171.** The Forest icon keeps a Chalk or White symbol.
- Quince on Chalk is 1.92:1 and is prohibited.

## Wordmark and lockups

The wordmark is custom monoline lettering from #171 (no font dependency). `QuincestoneLockup` combines symbol and wordmark with an optional app descriptor:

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

Do not: place Quince on Forest or Chalk; stretch, rotate or outline the symbol; use the master drawing below 32 px; add effects; combine the symbol with another company mark inside one container; use "Cornerstone Q" as a public name (see [trademark.md](trademark.md)).
