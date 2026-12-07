# Visual regression and testing

Status: kitchen-sink layers **IMPLEMENTED** in `packages/ui-verification` and wired into `.github/workflows/design-system.yml`. They are **VERIFIED** by a local run in `mcr.microsoft.com/playwright:v1.61.1-noble` (126 tests, 0 failures; baselines generated in one run and then matched without updating); CI evidence is recorded on the integration candidate PR. App-level layers remain **PLANNED**. The proposal's own checks still run in `source/verify.mjs` and `source/acceptance.mjs` (see [evidence.md](evidence.md)).

## Integration candidate coverage

| Layer | Status | Where |
| --- | --- | --- |
| Name coverage (`var(--qs-*)` in all six apps) | **IMPLEMENTED** | `packages/config/src/edition.test.ts`; fails on any new undefined name. Three pre-existing dangling names in `apps/web/src/marketing.css` are listed explicitly |
| Edition contract (flag parsing, aliases, public assets, favicon markup) | **IMPLEMENTED** | `packages/config/src/edition.test.ts` (11 tests) |
| Default output gate | **IMPLEMENTED** | `scripts/brand-edition-check.mjs qvs3` and `qvs4` on `apps/web` and `apps/deals`, `brand-edition` CI job |
| Component unit tests | **IMPLEMENTED** | `packages/ui/src/primitives.test.ts` |
| Kitchen sink: keyboard (skip link, focus visible at every stop, tabs, menu, dialog, tooltip Escape, switch) | **IMPLEMENTED** | `e2e/keyboard.spec.ts` |
| Kitchen sink: reduced motion (nothing moves spatially, and the check is shown to be sensitive) | **IMPLEMENTED** | `e2e/motion.spec.ts` |
| Kitchen sink: RTL (`en-XB`) and pseudo-locale (`en-XA`, 40 percent longer) at 320 to 1440 px | **IMPLEMENTED** | `e2e/i18n.spec.ts` |
| Kitchen sink: responsive 320 to 1440 px, 24 by 24 px targets (WCAG 2.5.8), mobile header | **IMPLEMENTED** | `e2e/responsive.spec.ts` |
| Kitchen sink: axe-core 4.14.1, WCAG 2.2 A and AA, light, dark, RTL, pseudo-locale | **IMPLEMENTED** | `e2e/a11y.spec.ts` |
| Visual regression: light and dark at 390 and 1440, per engine, `maxDiffPixelRatio` 0.001 | **IMPLEMENTED** | `e2e/visual.spec.ts`, baselines in `e2e/visual.spec.ts-snapshots/` (12 images) |
| Engines | Chromium, Firefox, WebKit (Linux) | `playwright.config.ts` |
| Favicon in real tab strips | Chromium 149 and Firefox 161 **VERIFIED**; Safari and Edge **BLOCKED** | `docs/brand/identity-proposal/refinement/verification/tab-strip/` |
| App certification for Shop, Account, Deals and Admin | **PLANNED** | `scripts/certify-render.mjs` still covers `apps/web` and `apps/app` only |
| Compact density and 834 px visual baselines | **PLANNED** | |

Baselines must be generated in the pinned container so fonts and browser builds match CI:

```sh
docker run --rm --ipc=host -v "$PWD":/work -w /work mcr.microsoft.com/playwright:v1.61.1-noble \
  bash -lc "npm i -g pnpm@10.15.0 && pnpm install --frozen-lockfile && pnpm --filter @quincestone/ui-verification e2e:update"
```

### Manual checks that the sandbox cannot run (**BLOCKED**)

| Check | Why blocked | Script |
| --- | --- | --- |
| Safari (macOS, iOS) rendering and favicon | No macOS host | Tab-strip README, manual script |
| VoiceOver with Safari on the kitchen sink | No macOS or iOS host | Below |
| NVDA with Firefox on Windows | No Windows host | Below |
| TalkBack with Chrome on Android | No Android device | Below |
| Human recognition of the 16 px favicon | Needs participants | Tab-strip README, manual script |

Screen reader script, run on `pnpm --filter @quincestone/ui-verification kitchen-sink:build && pnpm --filter @quincestone/ui-verification kitchen-sink:serve`, then `http://127.0.0.1:4317/`, `?dir=rtl` and `?theme=dark`:

1. From the top, move by headings. Expect one h1 and a logical heading order.
2. Activate the skip link. Expect focus and announcement of the main region.
3. Tab to "Copy reference". Expect the name and the description "Copies the reference". Press Escape; the tooltip hides and focus stays.
4. Tabs: arrows move between tabs and the selected state is announced. In `?dir=rtl` the arrow directions swap.
5. Open the menu button with Enter, move with arrows, close with Escape. Focus returns to the button.
6. Open the dialog. Expect the title and description, focus inside, Escape closes, focus returns to the opener.
7. Toggle the switch with Space. Expect "on" and "off" (or "checked" and "not checked") announcements.
8. Move to the Email field, which renders a fixture error. Expect the error "Enter an email address" to be announced with the field (`role="alert"`, `aria-describedby`).
9. Record the assistive technology, browser and OS versions and every deviation verbatim in this file.

## Plan before this branch

### What existed

- `scripts/certify-render.mjs`, run by `.github/workflows/controlled-width.yml`, builds `@quincestone/web` and `@quincestone/app`, serves them on localhost, blocks external requests, and checks headings, overflow and axe-core at widths 320 to 1920 with reduced motion. It uploads screenshots as evidence.
- Shop, Account, Deals and Admin are not covered. There is no pixel-diff visual regression anywhere in the repository.

### Proposed layers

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

### Visual regression details

- Baselines are generated in CI on one runner image with fonts bundled from `packages/config/src/fonts`, never from system fonts, so text rendering is stable.
- Capture light and dark, standard and compact density, at 390 (DPR 2), 834 and 1440.
- `animations: "disabled"`, reduced motion, and a frozen clock. Network is blocked except localhost, as in `certify-render.mjs`.
- Pages render placeholder fixtures only. No production data, no live submissions.
- Baseline updates are a separate commit in the PR so reviewers see exactly which images changed.

### Manual checks before a surface adopts QVS 4

- VoiceOver (Safari, iOS) and NVDA (Firefox, Windows) on the main task of the surface.
- 200 percent zoom and 400 percent reflow.
- Windows High Contrast (forced colours).
- Any axe "needs review" item that pixel sampling cannot resolve (text over photography).
- The favicon in real Safari and Edge tab strips, light and dark, at DPR 1 and 2 (Chromium and Firefox are captured in the tab-strip verification).
