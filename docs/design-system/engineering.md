# Engineering architecture

Status: **PLANNED**. Nothing in this document is wired into an app. The source under `engineering/` is **IMPLEMENTED** as proposal code and type-checks against both React 18 (`apps/web`) and React 19 (the Next.js apps).

## Where things stand today (inspected on `main` 6f76e84)

- `packages/config` exports `./brand` (`brand.ts`: names, URLs, operating idea) and `./brand.css` (QVS 3 tokens, dark-first, neon `#7DFF8A`, Geist named but never loaded).
- `packages/ui` exports `./primitives`, `./primitives.css`, `./empty-state` and `./brand-signature`. Its `primitives.tsx` already defines `Heading`, `Text`, `Label`, `Button`, `Input`, `Textarea`, `Surface`, `Status`, `Divider`.
- No app declares `@quincestone/config` or `@quincestone/ui` as a dependency. Every app imports by relative path, for example `import "../../../../packages/config/src/brand.css"` in each Next.js layout, and `apps/web` imports `QuincestoneWordmark` from `../../../../packages/ui/src/brand-signature`.
- No app sets `data-qs-theme`. No app loads a web font.

## Target package layout

```
packages/config/src/
  brand.ts                 unchanged: names, URLs, allowlists (authority for destinations)
  brand.css                becomes a one-line @import of tokens.css during migration, then removed
  tokens.css               generated, QVS 4 values with QVS 3 names
  tokens.ts                generated, typed constants
  quincestone.tokens.json  generated, W3C Design Tokens format for design tools
  fonts.css, fonts/        self-hosted Inter and JetBrains Mono subsets plus licences
packages/ui/src/
  index.ts                 public API
  primitives.tsx ... commerce.tsx, brand/, icons/, styles/components.css
```

Exports to add to `packages/config/package.json`: `./tokens.css`, `./tokens`, `./fonts.css`, `./tokens.json`. To `packages/ui/package.json`: `.` (index), `./styles.css`, plus the existing subpaths kept as re-exports until their consumers move.

The generator (`source/tokens.py`) moves to `packages/config/scripts/` and runs in CI with a check that the committed outputs match.

## Server and client boundaries

- Server-safe modules: `primitives` (except `Switch`), `commerce`, `brand`, `icons`. They hold no state and can render in React Server Components.
- Client modules carry `"use client"`: `switch`, `feedback`, `navigation`, `data`, `overlay`.
- No component reads credentials, environment variables, Supabase clients or authority. Components take data and render it; every consequential action is a callback the app wires to its own server boundary.
- `EcosystemSwitcher` takes `destinations` from `brand.ts`; it never builds URLs from input. Return-URL allowlisting stays in Account.

## Migration from QVS 3 (proposed order)

Each step is its own PR with its own verification. Nothing here is started.

1. **Declare dependencies.** Add `"@quincestone/config": "workspace:*"` and `"@quincestone/ui": "workspace:*"` to each app that uses them and replace relative imports with package imports. No visual change. Lockfile updated at the root only.
2. **Swap token values.** Replace the body of `brand.css` with QVS 4 `tokens.css`. Because all 144 QVS 3 names that apps reference still resolve (`verification/legacy-coverage.md`), this is a value swap. Visual change: light default, Forest accent. Apps that must stay dark set `data-qs-theme="dark"` on `html`; Admin does this permanently.
3. **Load fonts.** Import `fonts.css` and preload `InterVariable-latin.woff2` in each app root. This is new behaviour: today every app renders a system font.
4. **Adopt components** surface by surface, starting with the shells (`SiteHeader`, `AppShell`). Reconcile the existing `packages/ui` primitives: the QVS 4 versions keep the same names and are a superset, so existing call sites are checked one by one rather than replaced in bulk.
5. **Remove aliases** listed in the compatibility block of `tokens.css` once no app references them.

## Constraints kept

- One root lockfile. The review harness dependencies in this directory are installed into a gitignored `node_modules` and are not product dependencies.
- No secrets, service-role keys or production data appear in any composition, board or test page.
- The design system never decides authorization, price, payment or publication state.
