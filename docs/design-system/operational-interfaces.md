# Operational interfaces and dashboards

Status: **PLANNED**. Compositions: [Business OS](compositions/business-os-desktop.png), [Deals](compositions/deals-desktop.png), [Admin](compositions/admin-desktop.png).

Business OS, Deals and Admin are where consequential work happens. The design rules here exist so the interface never overstates what the system knows or what the person may do.

## Dashboards

- A dashboard answers "what needs me now". Lead with queues that need a decision (escalations, offers awaiting response, Human Review items), then signals, then history.
- `Stat` shows a value, a label and, where known, the comparison period. Values are computed from records the person can see. A stat with no connected source says "Not connected" in text, not a zero and not a dash. The Business OS composition does this for "Workflow runs today".
- No decorative charts. A chart appears only when the trend changes a decision. Data colours come from `--qs-data-1` to `--qs-data-8` in order, with labels on the series rather than a colour-only legend.
- Time is shown in the viewer's time zone with the zone named on hover or in the column header.

## Authority cues

| Cue | Where | Meaning |
| --- | --- | --- |
| Dark theme plus environment bar | Admin, every screen | You are in the internal control plane. The bar names the environment ("Production") and states that every action is audited. |
| `Operator` status in the header | Admin | The session has platform operator authority, which ordinary identity or workspace membership never implies. |
| Workspace switcher | Business OS, Deals | The current workspace is always named. Changing it changes what data is shown. |
| Lock note beside a disabled action | Admin launch gates, approvals | The action exists, and the reason it is unavailable is stated ("Launch stays disabled until every gate passes"). |
| Edge attribution | Recommendations | Edge recommended this. A person or policy decides. The approve control is never labelled as Edge's. |

The interface reflects authority; it never grants it. Visibility of a button is not permission. The server re-checks every action.

## Human Review and consequential actions

- A review item shows: what is proposed, who or what proposed it, the policy that requires review, the evidence, and the consequence of each choice.
- The alternative to approval (decline, request changes) is always a visible button beside it, never hidden in a menu. Destructive or irreversible choices use the `destructive` variant and a confirming dialog that names the consequence and who is told.
- After an action the timeline records actor, time and outcome. The UI shows "pending" until the server confirms.

## Deals

- A deal shows its reference (QSD-0000 in mono), counterparty, stage (`Stepper`), current terms, and a timeline of offers.
- Offers and counteroffers are records; the composer never edits a previous offer.
- Payment state comes from the server. A redirect back from a payment provider never shows "Paid" by itself.

## Admin

- Dark by default; the light theme is not offered in Admin so the context cannot be confused with customer surfaces.
- Launch gates list each gate key in mono with its state. Launch remains disabled until all pass, mirroring `private.commerce_product_launch_ready`.
- Audit log entries are read-only.
