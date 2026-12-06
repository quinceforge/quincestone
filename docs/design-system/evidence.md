# Evidence

This proposal separates three kinds of claim. Only the first is evidence.

## Computed (reproducible from `source/`)

| Claim | Result | Source |
| --- | --- | --- |
| Semantic colour contrast, both themes | 93 pairings, 0 failures | `verification/contrast.md` |
| Prohibited brand pairings | Quince on Forest 2.98:1, Quince on Chalk 1.92:1 | `verification/contrast.md` |
| QVS 3 names still resolve | 144 of 144 referenced names | `verification/legacy-coverage.md` |
| No horizontal overflow | 0 failing of 36 (6 surfaces × 320, 390, 834, 1024, 1440, 1920) | `verification/verification.md` |
| axe-core 4.14.1, WCAG 2.0, 2.1, 2.2 A and AA tags | 0 violations on 10 pages × 1440 and 390; 14 items need review (resolved below) | `verification/verification.md` |
| Keyboard behaviour | 15 of 15 assertions (skip link, tabs, menu, dialog trap and return, switch, table sort, no runtime errors) | `verification/verification.md` |
| Focus visible | 38 of 38 Tab stops | `verification/verification.md` |
| Reduced motion | standard, slow, page 0 ms; toast animation none | `verification/reduced-motion.json` |
| Font payload | Latin page 72.1 KB versus 344 KB unsubset | `verification/verification.md` |
| axe "needs review" contrast items, resolved by glyph-pixel sampling | 67 items on compositions (1440 and 390) and boards (1440), 0 fail | `verification/acceptance.md` |
| Accessibility tree | One h1, no skipped heading levels, no unnamed controls, skip link first, on all 6 compositions | `verification/acceptance.md` |
| Font timing under Lighthouse mobile throttling (median of 3) | Corporate FCP 1116 ms, Shop 1180 ms, Business OS 1120 ms; fonts ready within 11 ms of FCP; CLS at most 0.0002 | `verification/acceptance.md` |
| Responsive sweep, Corporate and Shop at 10 widths | 0 overflow, 0 targets under 24 px, h1 above the fold at every width | `verification/acceptance.md` |
| Set Stone at 16 px | Grey edge share 0.26 at DPR 1 (0.41 for the #171 micro), 0.14 at DPR 2 | [refinement optical](../brand/identity-proposal/refinement/verification/optical.md) |
| Set Stone resemblance screen | Highest feature overlap 0.670 (generic Q archetype) versus 0.756 (Quora) for #171; Cornerstone OnDemand rose from 0.313 to 0.660 | [refinement resemblance](../brand/identity-proposal/refinement/verification/resemblance.md) |
| No raw colours in component, composition or board CSS | 0 hex, 0 rgb | `verification/verification.md` |
| Symbol joint at small sizes | Stone separate from the ring for the selected drawing at 16 to 48 px, DPR 1 and 2 | `verification/verification.md` |
| Type safety | `tsc --strict` passes against React 18 and React 19 type definitions | run `npx tsc -p tsconfig.json` |

All of these were computed on the proposal's own pages (compositions, boards and a hydrated kitchen sink) in Chromium via Playwright 1.61.1. **None is evidence about a deployed Quincestone app.**

## Marginal results

- The Set Stone master closes its joint at 16 and 20 px. The library never selects it below 32 px; the 16 px drawing and micro exist for that reason.
- The 16 px drawing's stone corner reaches about 1.2 px past the curve. That is a deliberate trade for a whole-pixel square.
- The Set Stone raised its overlap with the Cornerstone OnDemand favicon (0.313 to 0.660). Professional clearance must cover it ([trademark.md](trademark.md)).
- The smallest rendered text on Corporate and Shop is 11 px (image labels and badges); it passes contrast but is a legibility judgement.
- Pixel-sampled contrast settles axe's undecided items for these compositions only. It is not a substitute for a manual review on real pages.

## Design judgement (not verified)

The Set Stone symbol, the editorial Corporate and Shop compositions, the conceptual art, the principles taken from the [reference study](research/reference-study.md), the choice of light as the default theme, the Forest accent, Inter, the type scale, density values, motion curves, navigation structure, Shop department presentation and all composition layouts are design decisions. They have not been tested with users.

## Not done

- Screen-reader testing (VoiceOver, NVDA, TalkBack). PLANNED; the accessibility-tree walkthrough is a proxy, not a substitute.
- The favicon in real browser tab strips. PLANNED; [board R3](../brand/identity-proposal/refinement/boards/r3-favicon-tabs.png) is a rendered mock.
- Recognition or preference testing of the Set Stone with people.
- Forced-colours (Windows High Contrast) review.
- Testing in Firefox and Safari.
- Any test of a real app with QVS 4 applied. No app was changed.
- User research on the Shop departments or the light default.
- Legal trademark clearance (see [trademark.md](trademark.md) and the [clearance register](../brand/identity-proposal/refinement/trademark-clearance-register.md)).
- Vercel project and domain attachment for Deals. Only DNS, HTTP, TLS and RDAP were checked ([hostnames-and-repository.md](hostnames-and-repository.md)).
