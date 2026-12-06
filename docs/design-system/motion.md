# Motion

Status: **PLANNED**. Board: [10-motion](boards/10-motion.png). Evidence: `verification/reduced-motion.json`.

Motion explains change: where something came from and where it went. It is short, calm and never decorative. Nothing loops, bounces or plays on page load.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--qs-motion-duration-instant` | 0ms | State that must not animate |
| `--qs-motion-duration-fast` | 120ms | Hover, press, focus colour |
| `--qs-motion-duration-standard` | 200ms | Menus, tooltips, toasts |
| `--qs-motion-duration-slow` | 320ms | Dialogs, drawers |
| `--qs-motion-duration-page` | 480ms | Route-level transitions |
| `--qs-motion-ease-standard` | cubic-bezier(0.2, 0, 0, 1) | Movement within the page |
| `--qs-motion-ease-enter` | cubic-bezier(0, 0, 0, 1) | Elements arriving |
| `--qs-motion-ease-exit` | cubic-bezier(0.3, 0, 1, 1) | Elements leaving |
| `--qs-motion-distance` | 8px | Maximum translate for entering elements |

## Rules

- Animate `opacity` and `transform` only.
- Exit is faster than enter.
- Loading indicators appear after 300 ms so fast responses do not flash a spinner.
- Progress that has a known value uses `ProgressBar` with the value, not an indeterminate spinner.
- Never animate a price, a status change or a count in a way that delays the final value being readable.

## Reduced motion

Under `prefers-reduced-motion: reduce`, `tokens.css` sets `standard`, `slow` and `page` durations and the distance to 0. Components inherit this with no extra code. `fast` stays at 120 ms so colour and opacity changes remain perceivable without movement. Verified: standard 0 ms, slow 0 ms, page 0 ms, toast animation none.
