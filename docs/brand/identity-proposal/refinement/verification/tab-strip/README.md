# Set Stone favicon in real browser tab strips

Real headed browsers, real tab chrome, captured from an X11 display (Xvfb, Ubuntu 24.04) on 2026-12-06. This replaces the rendering proxy in [board R3](../../boards/r3-favicon-tabs.png) for the two browsers listed. It does not cover Safari, Edge, pinned tabs, bookmarks bars or the Windows taskbar.

## Setup

| | |
| --- | --- |
| Chromium | Google Chrome for Testing 149.0.7827.55 (the Playwright 1.61.1 Chromium build), headed, `--force-device-scale-factor=1` or `2`, dark captures with `--force-dark-mode` |
| Firefox | Mozilla Firefox 161.0.1 from the official Mozilla APT repository (`packages.mozilla.org`), headed, `layout.css.devPixelsPerPx` `1`, dark captures with `ui.systemUsesDarkTheme=1` and `extensions.activeThemeID=firefox-compact-dark@mozilla.org` |
| Page | Three tabs of a static page served from `127.0.0.1` with the refinement assets `favicon.ico`, `favicon.svg` and `apple-touch-icon.png` |
| Markup | The markup `@quincestone/config` now ships under `QS_BRAND=qvs4` (below) |
| Capture | Full-resolution grab of the display, cropped to the top of the browser window. No scaling. |

```html
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
```

## Captures

| Browser | Scheme | DPR | Capture |
| --- | --- | ---: | --- |
| Chromium 149 | light | 1 | ![Chromium light DPR 1](chromium-149-light-dpr1.png) |
| Chromium 149 | dark | 1 | ![Chromium dark DPR 1](chromium-149-dark-dpr1.png) |
| Chromium 149 | light | 2 | ![Chromium light DPR 2](chromium-149-light-dpr2.png) |
| Chromium 149 | dark | 2 | ![Chromium dark DPR 2](chromium-149-dark-dpr2.png) |
| Firefox 161 | light | 1 | ![Firefox light DPR 1](firefox-161-light-dpr1.png) |
| Firefox 161 | dark | 1 | ![Firefox dark DPR 1](firefox-161-dark-dpr1.png) |

## Measurements

From [`measure_tabstrip.py`](measure_tabstrip.py) ([`tabstrip-measurements.json`](tabstrip-measurements.json)), first tab's icon, device pixels. Definitions match [optical.md](../optical.md).

| Capture | Icon box | Tab | Ink | Contrast | Grey edge share | Parts at 50% |
| --- | --- | --- | --- | ---: | ---: | ---: |
| Chromium light DPR 1 | 14 x 14 | `#FFFFFF` | `#146E5C` | 6.15:1 | 0.24 | 2 |
| Chromium dark DPR 1 | 14 x 14 | `#3C3C3C` | `#81C9B0` | 5.73:1 | 0.24 | 2 |
| Chromium light DPR 2 | 30 x 30 | `#FFFFFF` | `#146B5A` | 6.40:1 | 0.14 | 2 |
| Chromium dark DPR 2 | 30 x 30 | `#3C3C3C` | `#83CBB2` | 5.86:1 | 0.15 | 2 |
| Firefox light DPR 1 | 14 x 14 | `#FFFFFF` | `#146B5A` | 6.40:1 | 0.19 | 2 |
| Firefox dark DPR 1 | 14 x 14 | `#171519` | `#83CBB2` | 9.63:1 | 0.21 | 2 |
| Before the fix: Chromium dark DPR 1 | 14 x 14 | `#3C3C3C` | `#146B5A` | **1.72:1** | 0.21 | 2 |

The 16 px drawing holds in both browsers: the stone stays a separate part from the ring at DPR 1 and 2, and the grey edge share (0.19 to 0.24 at DPR 1) matches the computed screen (0.26). No change to `source/refined.py` was needed. Chromium resamples the SVG at DPR 1, which shifts the ink a few levels (`#146E5C`, `#81C9B0`) without changing the reading.

## Defect found and fixed: dark tab strips in Chromium

The refinement README recommended `sizes="16x16 32x32 48x48"` on the ICO. With that markup Chromium 149 picks the ICO for a 16 px tab and never uses the SVG, so the dark-scheme fill does not apply: Forest on a `#3C3C3C` dark tab at **1.72:1**.

![Before: Chromium dark tab strip, ICO declares 16x16](before-chromium-149-dark-dpr1-ico-declares-16x16.png)

With the ICO declared as `32x32`, Chromium uses the SVG and its `prefers-color-scheme: dark` Mint fill (5.73:1). The ICO still contains its 16, 32 and 48 entries for browsers without SVG favicon support. The fix is in `packages/config/src/edition.ts` (`qvs4Icons`), `packages/config/build/index.mjs` (Vite head rewrite), the refinement README snippet, and a regression test in `packages/config/src/edition.test.ts`.

Firefox was captured only with the shipped markup; its behaviour with the old markup was not tested.

## Status

| Check | Status |
| --- | --- |
| Chromium 149 tab strip, light and dark, DPR 1 and 2, Linux | **VERIFIED** (captures above) |
| Firefox 161 tab strip, light and dark, DPR 1, Linux | **VERIFIED** (captures above) |
| Firefox at DPR 2 | **PLANNED** |
| Safari on macOS and iOS, including pinned tabs and the Safari 26 tinted tab bar | **BLOCKED**: no macOS host in the verification sandbox. Manual script below. |
| Edge on Windows, Windows taskbar and Start pins | **BLOCKED**: no Windows host. Manual script below. |
| Google Chrome stable (branded) | **PLANNED**: Chrome for Testing shares the Chromium favicon pipeline; the branded build was not installed |
| Human recognition at tab size | **BLOCKED**: needs participants. Manual script below. |

### Manual script: Safari (macOS) and Edge (Windows)

1. Build any app with `QS_BRAND=qvs4` and serve it, or serve this directory's markup with the files from `../../assets/favicon/`.
2. Open three tabs of the page. Capture the tab strip with the system light appearance, then dark.
3. Pin one tab (Safari: Window > Pin Tab; Edge: right-click > Pin tab). Capture again.
4. Add the page to the bookmarks bar or favourites bar. Capture.
5. Edge only: pin the site to the taskbar (Settings > More tools > Pin to taskbar). Capture at 100% and 150% display scaling.
6. Record browser and OS versions, and whether the dark capture shows Mint (`#83CBB2`) or Forest (`#146B5A`). Forest on a dark tab strip is a failure.
7. Add the captures and versions to this README and run `python3 measure_tabstrip.py` after adding their crop columns to `CAPTURES`.

### Manual script: human recognition

1. Recruit at least eight people who have not seen the proposal.
2. Show the Chromium light DPR 1 capture beside two other real tab strips for two seconds each, in random order.
3. Ask: "Which tab belongs to Quincestone?" and "What does the small icon look like to you?" Record answers verbatim.
4. Repeat with the dark capture.
5. Report the share that picked the Quincestone tab and every alternative reading (for example "G", "C", "speech bubble", "map pin"). Do not round up.
