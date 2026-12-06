# Evidence

This proposal separates three kinds of claim. Only the first is evidence.

## Computed (reproducible from `source/`)

| Claim | Result | Source |
| --- | --- | --- |
| Semantic colour contrast, both themes | 93 pairings, 0 failures | `verification/contrast.md` |
| Prohibited brand pairings | Quince on Forest 2.98:1, Quince on Chalk 1.92:1 | `verification/contrast.md` |
| QVS 3 names still resolve | 144 of 144 referenced names | `verification/legacy-coverage.md` |
| No horizontal overflow | 0 failing of 36 (6 surfaces × 320, 390, 834, 1024, 1440, 1920) | `verification/verification.md` |
| axe-core 4.14.1, WCAG 2.0, 2.1, 2.2 A and AA tags | 0 violations on 10 pages × 1440 and 390; 11 contrast items need manual review | `verification/verification.md` |
| Keyboard behaviour | 15 of 15 assertions (skip link, tabs, menu, dialog trap and return, switch, table sort, no runtime errors) | `verification/verification.md` |
| Focus visible | 38 of 38 Tab stops | `verification/verification.md` |
| Reduced motion | standard, slow, page 0 ms; toast animation none | `verification/reduced-motion.json` |
| Font payload | Latin page 72.1 KB versus 344 KB unsubset | `verification/verification.md` |
| No raw colours in component, composition or board CSS | 0 hex, 0 rgb | `verification/verification.md` |
| Symbol cut at small sizes | Visible for the selected drawing at 16 to 48 px, DPR 1 and 2 | `verification/verification.md` |
| Type safety | `tsc --strict` passes against React 18 and React 19 type definitions | run `npx tsc -p tsconfig.json` |

All of these were computed on the proposal's own pages (compositions, boards and a hydrated kitchen sink) in Chromium via Playwright 1.61.1. **None is evidence about a deployed Quincestone app.**

## Marginal results

- The micro symbol at 16 px on a DPR 1 screen has a 1.4 device-pixel gap with minimum ink 0.38. The cut is visible but weak. Use 20 px or larger at DPR 1.
- The 11 axe "incomplete" items are colour contrast over layered or translucent backgrounds that axe cannot resolve. They need a manual check.

## Design judgement (not verified)

The choice of light as the default theme, the Forest accent, Inter, the type scale, density values, motion curves, navigation structure, Shop department presentation and all composition layouts are design decisions. They have not been tested with users.

## Not done

- Screen-reader testing (VoiceOver, NVDA, TalkBack).
- Forced-colours (Windows High Contrast) review.
- Testing in Firefox and Safari.
- Any test of a real app with QVS 4 applied. No app was changed.
- User research on the Shop departments or the light default.
- Legal trademark clearance (see [trademark.md](trademark.md)).
