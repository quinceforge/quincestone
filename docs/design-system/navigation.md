# Navigation

Status: **PLANNED**. Board: [08-navigation](boards/08-navigation.png). Navigation labels on the board are the ones in the repository today; this proposal changes their presentation, not the routes.

## Two shells

| Shell | Surfaces | Behaviour |
| --- | --- | --- |
| `SiteHeader` + `SiteFooter` | Corporate web, Shop | Public pages. Header 64 px (56 px below 768). Primary links collapse into a drawer below 1024; `drawerExtra` adds sign-in and create-account actions to the drawer. |
| `AppShell` + `SideNav` | Account, Business OS, Deals, Admin | Authenticated work. Sidebar 248 px from 1280, 64 px icon rail from 768 to 1279 (labels stay in the accessibility tree), drawer below 768. Optional `environment` bar above the header. |

## Per surface

| Surface | Host (from `packages/config/src/brand.ts`) | Structure |
| --- | --- | --- |
| Corporate web | quincestone.com | Platform, Edge, Business, Commerce, Deals, Search, Sign in, Create account |
| Shop | shop.quincestone.com | Shop all, Our standard, Help, Search, Account, Bag; `DepartmentNav` for Drive, Living, Travel, Work (planned), Tech (planned) |
| Account | app.quincestone.com/account | Overview, Orders, Saved, Addresses, Businesses, Support; Settings: Profile, Security, Notifications, Payments |
| Business OS | app.quincestone.com | Operate: Command Center, Interactions, Traces, Escalations, Operational signals. Govern: Knowledge, Policies, Workflows. Platform: Integrations, Settings |
| Deals | quincestonedeals.app (unconfirmed) | Deals, Inbox, Trust, Create deal |
| Admin | admin.quincestone.com, internal | Overview, Edge assessments, Implementation proposals, Commerce, Media review |

Core and Edge never appear as destinations. They appear as attribution inside the surfaces that use them (see [brand.md](brand.md)).

## Moving between surfaces

- **Shop to Account and back.** Shop links to Account for sign-in and durable relationship pages. The return destination is chosen from a server allowlist; an arbitrary `return` URL is never accepted.
- **Account to Business OS.** Account lists businesses the person belongs to. Opening one goes to Business OS, which checks workspace membership on the server. Identity alone grants nothing.
- **EcosystemSwitcher.** A menu of other surfaces. Destinations are passed in from `brand.ts` (`EcosystemDestination[]`), never built from user input. Admin is excluded in code. The component renders nothing when the list is empty.
- **Deals is withheld** from cross-surface navigation, per `docs/09_DEPLOYMENT_AND_ENVIRONMENTS.md`, until the canonical hostname is confirmed (`quincestonedeals.app` versus `www.quincestonedeal.app`). The compositions show this: the switcher lists Shop, Account and Business OS only.

## Within a surface

- `PageHeader`: breadcrumbs, title, meta line, actions. One `h1` per page.
- `Breadcrumbs` appear from the second level down; the current page is not a link.
- `Tabs` switch views of the same object. They are not used for navigation between routes. `aria-controls` is set only when a panel exists.
- `Pagination` for long lists; tables show the count and range.
- `Stepper` for ordered processes (deal stages, onboarding). It shows completed, current, blocked and upcoming steps with shape and text, not colour alone.
- `SkipLink` is the first focusable element on every page.

## Mobile

- The app shell sidebar becomes a modal drawer that traps focus and returns it to the menu button.
- Primary actions stay reachable: if a header action is hidden below 768 it must appear in the page body or drawer.
- Shop department navigation scrolls horizontally with the current department visible and marked `aria-current`.
