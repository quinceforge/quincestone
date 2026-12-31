# QS-APP-010 — Business execution operating system

Outcome: one workspace-scoped operating workflow integrated with canonical Customers, Opportunities and Deals. Source only; review, migration and release authority are separate.

## Implemented

- Execution centre with exact project counts, active/review queues, and the signed-in member's unfinished assignments.
- Internal projects linked optionally to the existing customer directory. A separate **deal planning** mode binds at most one project to an accepted deal in the same workspace; it derives the customer reference from the existing opportunity when present.
- Owners/admins create and assign tasks and milestones to current workspace members. Members update their own assigned tasks, with explicit allowed transitions, expected versions and project-state guards.
- Canonical QDE delivery plans can be imported once as planning milestones. This does not mutate the QDE plan or imply execution or delivery.
- Planned → active → internal review → completed. Submission requires all recorded tasks done, at least one task, and a different current owner/admin reviewer with a note. Rejection returns to active. Cancellation requires a reason.
- Versioned internal text documents. Previous versions remain visible and immutable. Shared counterparty planning updates are a distinct append-only record: no automatic internal-document/task sharing. Active QDE counterparties can acknowledge a note, but not legally accept delivery.
- Canonical workspace events record every successful command, the derived actor and project. Exact request replay returns the original result; conflicting payloads fail. QDE acknowledgement is separately audited.
- Member-scoped reads and explicit RPC grants; all writes use locked server-derived membership, version checks, consistency constraints and project serialization. No browser direct writes.

## Activation and acceptance

Keep `QUINCESTONE_BUSINESS_EXECUTION_ENABLED` false until exact-head CI, full migration replay, independent Artemis acceptance and explicitly authorized Dev-only hosted runtime testing. Deals interoperability also requires the existing QDE flag. The App flag is a UI gating mechanism, not a replacement for database authorization.

Verify on authorized Dev: owner/admin versus assigned member, unrelated workspace, active/removed counterparty, role changes, project-to-task review, stale/replayed requests, protected prior document version, and responsive Personal/Business navigation. No production configuration or migrations have been performed.

Bounded reads: latest 100 projects, up to 100 members/customers/deals per selector, maximum 100 tasks/document versions/progress notes per project and up to 1,000 visible acknowledgement records. A single-owner workspace cannot self-certify project completion; it needs another authorized reviewer.

## Deferred, not implied

- Actual commercial execution/fulfillment, verified agreement and live billing are QDE authority; completing an internal or deal-planning project never changes a deal, payment, receipt or revenue.
- Role administration, invitations, external notifications, automation dispatch, file attachments/storage, customer acceptance of delivery, and financial analytics require separate qualified work. Existing workspace membership remains canonical; no second user/CRM/notification system has been added.
