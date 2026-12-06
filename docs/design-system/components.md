# Component library

Status: **PLANNED** (source **IMPLEMENTED** in this directory, not **CONNECTED** to any app). Source: `engineering/packages/ui/src/`. Boards: [04 light](boards/04-components-light.png), [05 dark](boards/05-components-dark.png).

All styling is in `styles/components.css` and uses tokens only: 0 hex and 0 rgb values (computed in `verification/verification.md`). Class names use the `qs-` prefix with BEM-style elements (`qs-button__icon`) and modifiers (`qs-button--secondary`).

## Inventory

| Module | Server-safe | Components |
| --- | --- | --- |
| `primitives` | yes | Heading, Text, Label, Eyebrow, VisuallyHidden, SkipLink, Kbd, Button, ButtonLink, IconButton, TextLink, Field, Input, SearchField, Textarea, Select, Checkbox, RadioGroup, SegmentedControl, Status, Tag, Divider, Surface |
| `switch` | client | Switch |
| `feedback` | client | Banner, ToastProvider, Toast, useToast, Skeleton, Spinner, ProgressBar, StateMessage, EmptyState |
| `navigation` | client | SiteHeader, SiteFooter, AppShell, SideNav, PageHeader, Breadcrumbs, Tabs, MenuButton, Pagination, Stepper, EcosystemSwitcher |
| `data` | client | DataTable, DescriptionList, Stat, StatGroup, Timeline, Price, Avatar, FilterBar |
| `overlay` | client | Dialog, Tooltip |
| `commerce` | yes | MediaFrame, ProductCard, DepartmentNav, QuantityStepper |
| `brand` | yes | QuincestoneSymbol, QuincestoneWordmark, QuincestoneLockup, CapabilityMark |
| `icons` | yes | Icon |

Client modules start with `"use client"`. Server components can import the server-safe modules directly.

## Buttons

| Variant | Use |
| --- | --- |
| `primary` | The one main action in a view. At most one per region. |
| `secondary` | Alternatives and cancel. |
| `tertiary` | Low-emphasis inline actions; transparent, underlined text. |
| `ghost` | Toolbars and dense rows. |
| `destructive` | Irreversible actions. Always paired with a confirming dialog that names the consequence. |

Sizes: compact 32, standard 40, large 48, hero 52. `loading` keeps the width, shows a spinner and the in-progress label ("Saving"), and sets `aria-busy`. Disabled buttons explain why nearby (for example "Launch stays disabled until every gate passes"); a disabled control is never the only signal.

## Status and tags

`Status` takes a `Tone` (`neutral`, `success`, `warning`, `error`, `info`, `accent`, `pending`) and always shows text plus a shape. `subtle` gives a tinted background for dense tables. `Tag` labels and filters; removable tags have a labelled remove button.

## Rules for every component

- Built on native elements first: `button`, `a`, `input`, `select`, `dialog`, `table`. ARIA is added only where native semantics do not exist (menus, tabs, switches).
- Every interactive state is visible: hover, focus-visible (2 px ring with a 2 px canvas gap), pressed, selected, disabled, loading, invalid.
- No component fetches data, reads authority, or decides what a user may do. Components render the state the server returns.
- Money is rendered by `Price` from integer minor units and an ISO currency through `Intl.NumberFormat`. Components never compute prices.
- Logical CSS properties only, so right-to-left works without overrides.
- Theme and density come from tokens, never from component props.

## Adding a component

Follow [governance.md](governance.md): show the need in at least two surfaces, design in both themes and both densities, add it to the kitchen sink (`source/kitchen-sink.tsx`) and the boards, and extend `source/verify.mjs` if it introduces new keyboard behaviour.
