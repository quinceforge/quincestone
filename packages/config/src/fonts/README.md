# QVS 4 web fonts

Self-hosted WOFF2 subsets used only when an app is built with `QS_BRAND=qvs4`. Default (QVS 3) builds do not copy, reference or preload any file in this directory.

## Sources and licences

| Family | Upstream release | Name table version | Licence | Licence file |
| --- | --- | --- | --- | --- |
| Inter Variable | [rsms/inter v4.1](https://github.com/rsms/inter/releases/tag/v4.1) (2024-11-16) | `Version 4.001;git-9221beed3` | SIL Open Font License 1.1 | [`Inter-LICENSE.txt`](Inter-LICENSE.txt) |
| JetBrains Mono | [JetBrains/JetBrainsMono v2.304](https://github.com/JetBrains/JetBrainsMono/releases/tag/v2.304) (2023-01-14) | `Version 2.304; ttfautohint (v1.8.4)` | SIL Open Font License 1.1 | [`JetBrainsMono-LICENSE.txt`](JetBrainsMono-LICENSE.txt) |

Name tables were read with fontTools 4.69.1: every file carries the OFL 1.1 licence string (name ID 13) and the OFL URL (name ID 14). Neither licence names a Reserved Font Name, so the subsets (Modified Versions under the OFL) may keep their family names.

What the OFL requires of us:

- Keep each licence file next to the fonts it covers. `syncBrandPublicAssets` copies both licence files into `/_qs/qvs4/fonts/` with the fonts, so the licence also travels with the deployed files.
- Do not sell the fonts by themselves. Bundling them with the apps is permitted.
- Keep the copyright notices. They are the first line of each licence file.

Attribution: "Inter by The Inter Project Authors (rsms), SIL OFL 1.1" and "JetBrains Mono by The JetBrains Mono Project Authors, SIL OFL 1.1". A credits page is not required by the OFL; if the corporate site adds one, use these lines.

## Files, subsets and sizes

| File | Bytes | Glyphs | Code points | Axes or weight | `unicode-range` (from `../fonts.css`) |
| --- | ---: | ---: | ---: | --- | --- |
| `InterVariable-latin.woff2` | 73,864 | 815 | 284 | wght 400 to 600, opsz 14 to 32 | Basic Latin, Latin-1, common punctuation, euro, trade mark, arrows and math signs used in UI |
| `InterVariable-latin-ext.woff2` | 86,632 | 1,073 | 701 | same | Latin Extended A and B, Latin Extended Additional, currency signs |
| `InterVariable-greek.woff2` | 26,344 | 396 | 338 | same | Greek and Coptic, Greek Extended |
| `InterVariable-cyrillic.woff2` | 19,240 | 152 | 101 | same | Basic Cyrillic, Ukrainian and Kazakh letters, numero sign |
| `JetBrainsMono-Regular-latin.woff2` | 33,820 | 513 | 227 | 400 | Basic Latin, Latin-1, punctuation, euro, trade mark, minus |
| `JetBrainsMono-Medium-latin.woff2` | 34,524 | 513 | 227 | 500 | same |
| **Total** | **274,424** | | | | |

Inter is instanced to the weight range the tokens use (400 to 600) and optical size 14 to 32. OpenType features kept in the Latin subset include `cv11`, `ss01`, `tnum` and `zero`, which `--qs-font-features` and `--qs-font-features-data` turn on.

## Performance

- `font-display: swap` on every face. Text renders immediately in the fallback stack (`ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif`) and swaps when Inter arrives.
- Only `InterVariable-latin.woff2` is preloaded (`qvs4FontPreloads`, rendered by `BrandHead` in Next.js apps and injected by the Vite plugin). An English page downloads 73,864 bytes of font before first text paint, against 344 KB for the unsubset Inter variable font (see `docs/design-system/verification/verification.md`).
- The other subsets download only when a page contains characters in their `unicode-range`. JetBrains Mono downloads only on pages that render monospace text.
- Files are served from `/_qs/qvs4/fonts/` on the app's own origin, so there is no third-party connection and no extra DNS or TLS handshake.
- Fonts are content-addressed by name only. Cache headers come from the hosting provider defaults; long-lived immutable caching with hashed names is **PLANNED**.
- A metric-matched fallback face (`size-adjust`, `ascent-override`) to reduce layout shift on swap is **PLANNED**.

## Updating

1. Download the new upstream release and confirm its licence is still OFL 1.1 with no Reserved Font Name.
2. Re-subset with the same ranges as `../fonts.css` and the same Inter instance range (wght 400 to 600, opsz 14 to 32).
3. Replace the files and licence texts, update the table above with new sizes and name table versions, and run `pnpm --filter @quincestone/config test` (it checks every file `fonts.css` references is copied with the licences).
