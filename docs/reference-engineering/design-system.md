# Reference engineering: design system integration (QVS 4 candidate)

Scope: how `@quincestone/config` and `@quincestone/ui` deliver the QVS 4 candidate to the six apps behind the `QS_BRAND=qvs4` build flag, and how the components are verified. Each section studies one public reference and transfers principles only. No code, token values, names, wording or branding are copied, and no dependency is added because a reference uses it.

Implementation: `packages/config/build/index.mjs`, `packages/config/src/edition.ts`, `packages/config/src/tokens.css`, `packages/ui/src/`, `packages/ui-verification/`, `.github/workflows/design-system.yml`. All references were read on 2026-12-06.

## GitHub Primer: theming through attributes and CSS variables

### Source and evidence

- Primer Primitives, usage and theming: https://primer.style/product/primitives/
- Repository and licence (MIT): https://github.com/primer/primitives

### Observed architecture or workflow

Primer publishes design tokens as CSS variables, grouped by concern (size, typography) and by theme (one file per colour theme). Themes are selected with data attributes on a high-level element: `data-color-mode` (`light`, `dark` or `auto`), plus `data-light-theme` and `data-dark-theme` to choose which theme each mode uses. Components read functional tokens such as `--fgColor-default`, never palette values. Legacy JS theme values resolve to the same CSS variables.

### Transferable principle

1. A theme is a set of values behind stable role names, chosen by an attribute on the document, not by component props.
2. Colour mode and theme are separate decisions; `auto` follows the operating system.
3. Components consume role tokens only, so a theme change needs no component change.
4. Old and new APIs can resolve to the same variables during a migration.

### Quincestone current implementation

Under `QS_BRAND=qvs4`, `brandHtmlAttributes(surface)` sets `data-qs-theme` (`light`, or `dark` for Admin) and `data-qs-brand="qvs4"` on `<html>`. `tokens.css` defines role tokens for `:root`/`light`, `dark` and an opt-in `system` mode that follows `prefers-color-scheme`. `components.css` reads role tokens only. QVS 3 builds render no attributes and keep `brand.css`.

### Gap

- No app offers a user-selected scheme; the theme is fixed per surface.
- There is no high-contrast theme. `components.css` has a `forced-colors: active` block, but `prefers-contrast: more` is not handled.
- Brand edition and colour mode are both attributes, but only colour mode is a runtime concern; the edition must stay a build-time constant.

### Proposed correction

- Keep the edition out of runtime state: `brandEdition` is inlined at build time and an invalid `QS_BRAND` fails the build (**IMPLEMENTED**).
- Keep per-surface defaults in one function, `qvs4Theme(surface)` (**IMPLEMENTED**).
- A user-selected scheme stored with the Account profile and a `prefers-contrast: more` token set: **PLANNED**, after the identity is approved.

### Implementation evidence

`packages/config/src/edition.ts` (`brandEdition`, `qvs4Theme`, `brandHtmlAttributes`), `packages/config/build/index.mjs` (`resolveBrandEdition`, `define` and `env` inlining), `apps/*/src/app/layout.tsx`.

### Acceptance tests

- `packages/config/src/edition.test.ts`: defaults to QVS 3, rejects any value other than unset, `qvs3` or `qvs4`, and renders no attributes in an unflagged build.
- `packages/ui-verification/e2e/a11y.spec.ts`: axe-core 4.14.1, WCAG 2.2 A and AA, light and dark, Chromium, Firefox and WebKit.
- `scripts/brand-edition-check.mjs qvs3|qvs4`: run by the `brand-edition` job on `apps/web` and `apps/deals`.

### Licensing and security constraints

Primer Primitives is MIT licensed; nothing from it is copied or installed. Theme attributes carry no authority: `data-qs-theme` and `data-qs-brand` are presentation only and are never read by server code.

## Shopify Polaris: one framework, a component subset per surface

### Source and evidence

- Polaris references: https://shopify.dev/docs/api/polaris
- The previous React repository, now archived: https://github.com/Shopify/polaris

### Observed architecture or workflow

Polaris is one UI framework built on web components and used across every app surface Shopify renders (App Home, Admin, Checkout, Customer accounts, Point of Sale). Each surface has its own extension APIs and its own subset of Polaris components. A component available in one surface is not implied to be available in another.

### Transferable principle

1. One token and component source keeps surfaces consistent.
2. Each surface publishes an explicit allowlist; consistency does not mean every component everywhere.
3. The surface, not the component, decides what is permitted.

### Quincestone current implementation

All six apps depend on `@quincestone/config` and `@quincestone/ui` as `workspace:*`. The surface is passed explicitly (`brandHtmlAttributes("shop")`, `"deals"`, `"admin"` and so on). `docs/design-system/components.md` describes per-surface use, for example price and quantity in Shop and negotiation states in Deals.

### Gap

- The allowlist is documentation only. Nothing stops Admin from importing `Price` or Shop from importing an operator banner.
- Apps adopt the shared components gradually; most screens still use app-local markup under QVS 4 (app-level adoption is **PLANNED**).

### Proposed correction

- Per-surface allowlist enforced by a lint rule or a test over app imports: **PLANNED**, once apps adopt shared components beyond the shell and marks.
- Until then, components stay presentational and never decide price, stock, membership or authority (documented in `packages/ui/README.md`).

### Implementation evidence

`apps/*/package.json` (workspace dependencies), `apps/*/src/app/layout.tsx` and `apps/web/src/main.tsx` (surface passed explicitly), `packages/ui/README.md` (boundaries).

### Acceptance tests

- Root `pnpm check` type-checks every app against the packages' public exports.
- `pnpm --filter @quincestone/web build` and `pnpm --filter @quincestone/deals build` in both editions (the `brand-edition` CI job).
- An allowlist test is **PLANNED** with the correction above.

### Licensing and security constraints

Public documentation only. Polaris code is not used; the archived React repository does not declare a standard SPDX licence, which is a further reason not to reuse it. Surface separation in the UI is not an authorization control: Shop, Deals and Admin authority remains enforced at server and database boundaries.

## IBM Carbon: role tokens that never change across themes

### Source and evidence

- Carbon themes overview: https://carbondesignsystem.com/elements/themes/overview/
- Themes package (Apache-2.0): https://github.com/carbon-design-system/carbon/tree/main/packages/themes

### Observed architecture or workflow

Carbon defines a theme as values assigned to tokens. A token is a role-based identifier that is universal and never changes across themes; its role cannot change either. Only the value differs between the White, Gray 10, Gray 90 and Gray 100 themes. Customising a theme means overriding values, not renaming tokens, so components need no change.

### Transferable principle

1. Token names are the contract between the system and its consumers.
2. A new visual edition changes values behind the same names.
3. Every name a consumer references must resolve in every theme.

### Quincestone current implementation

QVS 4 `tokens.css` keeps QVS 3 names and adds aliases for every QVS 3 custom property the six apps reference, so switching `@quincestone/config/theme.css` from `brand.css` to `theme-qvs4.css` restyles the apps without editing app CSS. The switch is a build alias (`editionAliases`), so default builds keep byte-identical QVS 3 output (verified on `apps/web`).

### Gap

`apps/web/src/marketing.css` references `--qs-light-text-secondary`, `--qs-type-body-lg` and `--qs-type-h2`, which neither edition defines. These are pre-existing in QVS 3 production and fall back to inherited values.

### Proposed correction

- Keep the legacy coverage test, with the three dangling names listed explicitly so any new dangling name fails (**IMPLEMENTED**).
- Define or remove the three names in the corporate web migration: **PLANNED**. Not changed here, to keep QVS 3 output identical.

### Implementation evidence

`packages/config/src/tokens.css`, `packages/config/build/index.mjs` (`editionAliases`), `packages/config/src/edition.test.ts` ("define every QVS 3 --qs-* custom property the six apps reference").

### Acceptance tests

- `packages/config/src/edition.test.ts`: legacy coverage, stylesheet aliases resolve to QVS 3 by default.
- `scripts/brand-edition-check.mjs qvs3`: default output contains no QVS 4 geometry, fonts, favicons or markers.

### Licensing and security constraints

Carbon is Apache-2.0; no Carbon tokens, values or Sass are used. Token files are generated by `docs/design-system/source/tokens.py` and are not hand-edited.

## Radix Primitives: accessible behaviour as part of the component

### Source and evidence

- Accessibility overview: https://www.radix-ui.com/primitives/docs/overview/accessibility
- Tooltip API and keyboard interactions: https://www.radix-ui.com/primitives/docs/components/tooltip
- Repository and licence (MIT): https://github.com/radix-ui/primitives

### Observed architecture or workflow

Radix components follow the WAI-ARIA Authoring Practices and ship roles, focus management and keyboard behaviour with the component, so consumers get the expected pattern without re-implementing it. Tabs and Dialog have keyboard expectations built in. The Tooltip opens on focus or hover, closes on Escape, Enter or Space without delay, and positions itself with collision avoidance (`avoidCollisions`, `collisionPadding`) against a boundary.

### Transferable principle

1. Keyboard and focus behaviour belong to the component, not to each screen.
2. Content shown on hover or focus must be dismissible without moving the pointer or focus.
3. The accessible description belongs on the element that receives focus.
4. Overlays must stay inside the viewport.

### Quincestone current implementation

- Tabs use a roving tabindex; Arrow keys swap under `dir="rtl"`.
- Dialog uses native `<dialog>` with `showModal()`: browser focus trap, inert background, Escape, focus returned to the opener.
- MenuButton handles arrows, Home, End and Escape and returns focus.
- Tooltip, before this PR, was CSS only: it could not be dismissed with Escape, and `aria-describedby` sat on a wrapper `<span>`, so the focused button had no description.

### Gap

- Tooltip failed WCAG 2.2 SC 1.4.13 (dismissible) and did not describe its trigger.
- Tooltip has no collision handling; near the inline edge of a 320 px viewport it is clipped to `max-inline-size` instead of flipping.
- Firefox makes the scrolling tab list focusable, and it had no focus indicator.

### Proposed correction

- Tooltip: Escape hides the bubble without moving focus, hover or focus restores it, and the description is attached to the trigger element (**IMPLEMENTED**).
- `.qs-tabs__list:focus-visible` outline for Firefox (**IMPLEMENTED**).
- Collision-aware tooltip placement without a new dependency: **PLANNED**.

### Implementation evidence

`packages/ui/src/overlay.tsx` (`Tooltip`), `packages/ui/src/navigation.tsx` (`Tabs`, `MenuButton`), `packages/ui/src/styles/components.css` (`.qs-tooltip[data-dismissed]`, `.qs-tabs__list:focus-visible`).

### Acceptance tests

`packages/ui-verification/e2e/keyboard.spec.ts` in Chromium, Firefox and WebKit:

- "tooltip describes its focused trigger and Escape hides it without moving focus"
- "tabs follow the roving tabindex pattern"
- "menu button opens with the keyboard, moves with arrows and returns focus on Escape"
- "dialog keeps focus inside, closes on Escape and restores focus to its opener"
- "every tab stop shows a visible focus indicator"

`e2e/i18n.spec.ts` checks RTL arrow keys and mirrored directional icons.

### Licensing and security constraints

Radix is MIT licensed; it is not installed and no code is copied. Behaviour was re-implemented from the WAI-ARIA Authoring Practices. Screen reader verification (VoiceOver, NVDA, TalkBack) is **BLOCKED** in the sandbox; see `docs/design-system/testing.md`.
