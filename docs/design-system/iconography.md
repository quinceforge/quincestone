# Iconography

Status: **PLANNED**. Source: `engineering/packages/ui/src/icons/`. Board: [06-icons](boards/06-icons.png).

## Construction

- 24 x 24 grid with a 2 px optical inset.
- Stroke 1.5 at 20 and 24 px, 1.75 at 16 px, so the line stays near one device pixel.
- Butt caps and mitre joins. Straight terminals and square corners echo the stone in the Set Stone symbol; no rounded line ends.
- Drawn as a single stroked path with `fill: none` and `currentColor`, so icons inherit text colour and theme.

## Sizes

| Size | Use |
| --- | --- |
| 16 | Dense UI: table cells, inline status, field errors |
| 20 | Default: buttons, menus, side navigation |
| 24 | Top-level navigation and touch targets |

## Set

71 icons, grouped by purpose: actions (search, menu, close, plus, minus, check, more, filter, sort, sort-asc, sort-desc, sliders, edit, trash, copy, link, external, download, upload), view (eye, grid, list, globe, moon, sun), status (info, success, warning, error, clock, lock, shield, shield-check, bell), people and places (user, users, workspace, home, pin), commerce (card, heart, bag, tag, truck, return, package), work (review, support, document, agreement, exchange, inbox, chart, signal, flag, audit, policy, workflow, integration, layers), direction (arrow-left, arrow-right, chevron-up, chevron-down, chevron-left, chevron-right), and the five Shop departments (drive, living, travel, work, tech).

## Rules

- An icon that carries meaning on its own gets a `title`, which gives it `role="img"` and an accessible name. Otherwise it is decorative (`aria-hidden`).
- An `IconButton` always has a text `label`. A tooltip does not replace the label.
- Status icons never appear without the status text.
- Directional icons are chosen per writing direction. In right-to-left layouts "continue" uses `arrow-left`.
- New icons are drawn on the grid by the design system owners. No third-party icon fonts or mixed sets.
