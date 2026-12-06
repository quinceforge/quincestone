# Accessibility and internationalisation

Status: **PLANNED**. Target: WCAG 2.2 level AA on every surface. Board: [12-i18n](boards/12-i18n.png). Evidence: `verification/verification.md`, `verification/contrast.md`.

## Accessibility rules

Perceivable:

- Text contrast at least 4.5:1, large text and non-text UI at least 3:1. Computed for every semantic pairing in both themes (93 pairs, 0 failures).
- Status, validation and selection never rely on colour alone: shape plus text.
- Text resizes to 200 percent and reflows at 320 CSS px without horizontal scrolling (computed: 0 overflow failures across six surfaces at 320 to 1920).

Operable:

- Everything works by keyboard. Focus is always visible: a 2 px ring with a 2 px canvas-coloured gap (computed: 38 of 38 Tab stops visible). Focus is never obscured by sticky headers (WCAG 2.2, 2.4.11).
- Skip link first on every page.
- Targets at least 24 by 24 px everywhere (2.5.8) and 44 px on coarse pointers.
- Dialogs trap focus, close on Escape and return focus to their trigger. Menus support arrow keys, Home, End and Escape.
- No action depends on dragging alone (2.5.7). No timeouts without a way to extend.

Understandable:

- `lang` on the document and on any passage in another language.
- Labels stay visible. Errors say how to fix the problem. Consistent help location (3.2.6) in the footer and app shell.
- Authentication never requires a cognitive test (3.3.8).

Robust:

- Native elements first; ARIA only for patterns HTML lacks.
- Live regions: toasts are announced through a polite live region, spinners use `role="status"`, blocking errors use `role="alert"`.

Automated checks find only part of the problems. The proposal passes axe-core with 0 violations; 11 items need manual review (mostly contrast over layered backgrounds), and screen-reader testing with VoiceOver and NVDA has **not** been done. See [evidence.md](evidence.md).

## Internationalisation

- Logical CSS properties throughout (`margin-inline-start`, `inset-inline-end`), so `dir="rtl"` mirrors layouts without overrides. Board 12 shows the Business OS shell in Arabic.
- Directional icons are chosen per direction. Email addresses, references and code stay left to right inside right-to-left text.
- Layouts tolerate 30 to 40 percent text expansion; board 12 shows pseudo-localised strings. Buttons and tabs wrap or grow, never clip.
- Numbers, money, dates, lists and plurals use `Intl` APIs with the person's locale. `Price` formats integer minor units using each currency's ISO 4217 fraction digits.
- Strings are never concatenated from fragments; use message formats with named arguments.
- Script coverage: Inter covers Latin, Latin Extended, Greek and Cyrillic, all shipped as subsets. Arabic, Hebrew, CJK and Indic scripts fall back to platform fonts: **DEFERRED** until a governed pairing is chosen.
- Names: single "Full name" field, no assumption of first and last name order.
- Addresses follow the country's format; postcode is optional where the country has none.
