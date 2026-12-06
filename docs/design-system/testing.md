# Visual regression and testing

Status: **PLANNED**. The proposal's own checks run in `source/verify.mjs` and `source/acceptance.mjs` (see [evidence.md](evidence.md)). This document is the plan for running equivalent checks against the real apps.

## What exists today

- `scripts/certify-render.mjs`, run by `.github/workflows/controlled-width.yml`, builds `@quincestone/web` and `@quincestone/app`, serves them on localhost, blocks external requests, and checks headings, overflow and axe-core at widths 320 to 1920 with reduced motion. It uploads screenshots as evidence.
- Shop, Account, Deals and Admin are not covered. There is no pixel-diff visual regression anywhere in the repository.

## Proposed layers

| Layer | Tool | Runs on | Gate |
| --- | --- | --- | --- |
| Token integrity | `tokens.py` regenerate and diff; contrast table | every PR touching `packages/config` | Fail on drift or any contrast failure |
| Name coverage | `legacy-coverage` scan of `var(--qs-*)` in apps | every PR | Fail if an app references an undefined token |
| Raw colour lint | scan component and app CSS for hex and rgb | every PR | Fail on new raw colours outside `tokens.css` |
| Component behaviour | Vitest + Testing Library (already used by `apps/shop` and `apps/web`) | every PR touching `packages/ui` | Keyboard and ARIA assertions per component |
| Kitchen sink | Playwright on a built kitchen-sink page | every PR touching `packages/ui` | axe 0 violations, keyboard script, focus visible at every stop |
| Visual regression | Playwright `toHaveScreenshot` on the kitchen sink and one page per app | every PR | Diff threshold 0.1 percent of pixels; reviewed baselines |
| App certification | extend `certify-render.mjs` to all six apps | every PR | Existing overflow and axe checks at 320 to 1920 |
| Acceptance | port `source/acceptance.mjs`: pixel-sampled contrast for axe "needs review" items, accessibility tree, throttled font timing, responsive sweep | every PR touching a shell or home page | 0 contrast failures, one h1, no unnamed controls, skip link first, CLS under 0.1 |

## Visual regression details

- Baselines are generated in CI on one runner image with fonts bundled from `packages/config/src/fonts`, never from system fonts, so text rendering is stable.
- Capture light and dark, standard and compact density, at 390 (DPR 2), 834 and 1440.
- `animations: "disabled"`, reduced motion, and a frozen clock. Network is blocked except localhost, as in `certify-render.mjs`.
- Pages render placeholder fixtures only. No production data, no live submissions.
- Baseline updates are a separate commit in the PR so reviewers see exactly which images changed.

## Manual checks before a surface adopts QVS 4

- VoiceOver (Safari, iOS) and NVDA (Firefox, Windows) on the main task of the surface.
- 200 percent zoom and 400 percent reflow.
- Windows High Contrast (forced colours).
- Any axe "needs review" item that pixel sampling cannot resolve (text over photography).
- The favicon in real Chrome, Safari and Firefox tab strips, light and dark, at DPR 1 and 2.
