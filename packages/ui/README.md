# @quincestone/ui

Shared React components, marks and icons for the six Quincestone apps.

The component library is the QVS 4 integration candidate. Its stylesheet ships only when an app is built with `QS_BRAND=qvs4` (see [`@quincestone/config`](../config/README.md)). QVS 3 production output is unchanged: under QVS 3, `@quincestone/ui/styles.css` resolves to an empty file and the apps keep their current marks.

## Public exports

| Export | Server or client | Contents |
| --- | --- | --- |
| `@quincestone/ui` | mixed (see below) | Everything listed in the module table. |
| `@quincestone/ui/styles.css` | CSS | Stable entry every app imports. Resolves to `styles-qvs3.css` (empty) or `components.css` through the `@quincestone/config/build` helpers. Without the helpers it is the empty QVS 3 file. |
| `@quincestone/ui/components.css` | CSS | QVS 4 component styles. Requires the QVS 4 tokens (`@quincestone/config/theme-qvs4.css`). |
| `@quincestone/ui/styles-qvs3.css` | CSS | Empty placeholder for QVS 3 builds. |
| `@quincestone/ui/brand` | server | `QuincestoneSymbol`, `QuincestoneWordmark`, `QuincestoneLockup`, `CapabilityMark`, `QuincestoneApp`: Set Stone marks (pending trademark clearance). |
| `@quincestone/ui/brand-head` | server | `BrandHead`: root layout `<head>` additions (Latin Inter preload under QVS 4, nothing under QVS 3). |
| `@quincestone/ui/icons` | server | `Icon`, `ICONS`, `IconName`. Directional icons get `qs-icon--directional` and mirror under `dir="rtl"`. |
| `@quincestone/ui/primitives` | server, except `Switch` | Primitives listed below. |
| `@quincestone/ui/primitives.css` | CSS | Pre-existing QVS 3 primitive styles (heading, text, button, field, surface, status). Not imported by any app today; kept so the existing export does not break. |
| `@quincestone/ui/empty-state` | client | `EmptyState` (re-export from feedback). |
| `@quincestone/ui/brand-signature` | server | `QuincestoneQMark`: the QVS 3 mark used by `apps/web` (header and footer) in default builds. |

## Modules

| Module | `"use client"` | Components |
| --- | --- | --- |
| `primitives` | no | `Heading`, `Text`, `Label`, `Eyebrow`, `VisuallyHidden`, `SkipLink`, `Kbd`, `Button`, `ButtonLink`, `IconButton`, `TextLink`, `Field`, `Input`, `SearchField`, `Textarea`, `Select`, `Checkbox`, `RadioGroup`, `SegmentedControl`, `Status`, `Tag`, `Divider`, `Surface` |
| `switch` | yes | `Switch` |
| `commerce` | no | `MediaFrame`, `ProductCard`, `DepartmentNav`, `QuantityStepper` |
| `feedback` | yes | `Banner`, `ToastProvider`, `useToast`, `Toast`, `Skeleton`, `Spinner`, `ProgressBar`, `StateMessage`, `EmptyState` |
| `navigation` | yes | `SiteHeader`, `SiteFooter`, `AppShell`, `SideNav`, `PageHeader`, `Breadcrumbs`, `Tabs`, `MenuButton`, `Pagination`, `Stepper`, `EcosystemSwitcher` |
| `data` | yes | `DataTable`, `DescriptionList`, `Stat`, `StatGroup`, `Timeline`, `Price`, `Avatar`, `FilterBar` |
| `overlay` | yes | `Dialog`, `Tooltip` |

Server components may import any of these. Client modules carry their own `"use client"` directive, so the client boundary is the module, not the app.

## Boundaries

- Components render state; they never decide it. `Price`, `ProductCard`, `QuantityStepper`, `Status` and `DataTable` display values the server already authorised. A price, stock level, membership or payment state passed in from the browser is not authoritative.
- No component reads credentials, environment secrets or Supabase clients. Keep privileged code in app server boundaries.
- Marks: the Set Stone (`brand`) renders only behind `brandEdition === "qvs4"` in app code. Production keeps `QuincestoneQMark` until trademark clearance and owner approval are recorded.

## Verification

- `pnpm --filter @quincestone/ui test`: unit tests (`src/primitives.test.ts`).
- `pnpm --filter @quincestone/ui-verification e2e`: the kitchen sink in Chromium, Firefox and WebKit (keyboard, focus, reduced motion, RTL, pseudo-locale, 320 to 1440 px, axe-core WCAG 2.2 A and AA, visual baselines). Run it in `mcr.microsoft.com/playwright:v1.61.1-noble` to match the committed baselines; the `design-system` workflow does.
