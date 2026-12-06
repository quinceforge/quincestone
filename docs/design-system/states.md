# States

Status: **PLANNED**. Board: [07-states](boards/07-states.png). Components: `StateMessage`, `EmptyState`, `Banner`, `Toast`, `Skeleton`, `Spinner`, `ProgressBar`.

Every view is designed for all of its states before it ships. A view that only works with ideal data is unfinished.

| State | Pattern | Rules |
| --- | --- | --- |
| Loading | `Skeleton` at the final layout size; `Spinner` inside buttons | Show after 300 ms. Never shift layout when content arrives. |
| Empty | `StateMessage kind="empty"` | Say why it is empty and offer the next action ("No orders yet", "Browse the Shop"). Distinguish "nothing exists" from "nothing matches your filters". |
| Error | `StateMessage kind="error"` (`role="alert"`) | Say what failed, keep what still works, offer retry, and show a support reference when the server provides one. Never show a stack trace or raw error code alone. |
| Restricted | `StateMessage kind="restricted"` | Say what access is needed and how to request it. Do not reveal the content or its existence beyond what the person may know. |
| Pending | `StateMessage kind="pending"`, `Status tone="pending"` | The request was sent and the server has not confirmed. Payment confirmation, offer delivery and publishing use this until the server answers. |
| Success | `StateMessage kind="success"`, `Toast` | Confirm what happened using the server's response, and offer the follow-up or undo where it exists. |
| Partial | `Banner tone="warning"` above the content | Some data could not load; show what did and name what is missing. |
| Offline | `Banner` at the top of the app shell | Keep read-only content visible; disable actions that need the network and say why. |
| Not connected | Text in place of a value | A capability or integration is not connected. Never render a zero or placeholder number. |
| Planned | `Status tone="neutral"` "Soon", no link | A destination that does not exist yet, such as the Work and Tech Shop departments. |

## Feedback channels

- `Banner`: persistent context for the page (tax display, environment, partial data). Dismissible only when dismissing loses nothing.
- `Toast`: short confirmation of an action the person just took, with at most one action (Undo, View). Uses the inverse surface and `inverse-*` tokens. Errors that need action do not use toasts.
- Inline field errors: see [forms-and-tables.md](forms-and-tables.md).

## Truthful state

The interface never infers a state the server has not confirmed: no "Paid" from a redirect, no "Saved" from a click, no "Published" from a form submit, no stock or delivery promise without a verified field.
