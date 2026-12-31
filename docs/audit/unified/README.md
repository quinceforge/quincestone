# QS-UNIFIED-001 • Integration record

Draft only. The customer outcome is continuity from discovery through a verified commercial outcome and ongoing support. The six target applications share a single Supabase identity, migration history and operational records. The legacy Account remains in service. The API is the versioned integration boundary. It does not own a second database. Existing server handlers must keep privileged work outside the browser. See [the source register](sources.md) for the initial 80 PR heads.

|Area|Source status|Missing acceptance evidence|
|---|---|---|
|Corporate and Insight|IMPLEMENTED gateway, challenge verification, receipt replay, review and session checks|BLOCKED hosted challenge, owned paid report and service delivery|
|App and Account|IMPLEMENTED Personal links and membership-bound Business context|BLOCKED cross-host sign-in continuity, notifications, full invoice and support journey|
|Business|IMPLEMENTED workspace setup and existing operational routes|BLOCKED proposal execution and measured outcomes across all six stages|
|Deals|IMPLEMENTED scoped records, versioned terms, assigned decisions and audit|BLOCKED supplier comparison, onboarding counterparties, settlement and procurement|
|Retail|IMPLEMENTED catalogue, bag, payment and fulfillment controls from #238|BLOCKED stock, usage rights and delivery qualification, signed end-to-end provider evidence|
|Admin|IMPLEMENTED assessment review, sourcing, dispatch and margin entry points|BLOCKED full relationship, dispute, expenses and realized-profit reconciliation|
|API, security and data|IMPLEMENTED incremental SQL and isolated regressions|BLOCKED complete ledger rehearsal, independent security and recovery parity|

## Review boundaries

The Deals source uses #179's two negotiation migrations under new forward versions. Its separate wide grant migration is excluded. Corporate uses the existing assessment_payload and human review record. The gateway adds idempotency receipts and abuse controls. It does not issue an entitlement. Legacy public form callers including Shop remain a separate abuse-control review item. Keep the new Corporate intake and payment switches off until provider qualification. Deals uses host-local sessions against the same identity authority. Never copy tokens between domains. Enable QUINCESTONE_DEALS_LINKS_ENABLED only after validating the dedicated domain and session journey.

## Release sequence

1. Freeze the reviewed head, compare every applied migration name and blob, and inventory existing grants. Recheck #219 independently. Require a retained encrypted backup with matching role, row, sequence, ledger and catalog evidence. A prior failed restore is unusable.
2. Replay the entire ledger on a disposable compatible database, including concurrent rejection paths, legacy contracts and recovery. Reconcile the 29 previously pending migrations and three additions against current hosted state. Never rewrite prior history.
3. Require independent exact-commit CI and security review, five-width journey evidence and accessibility review. Test mismatched identities, unauthorized roles, stale quotes, replay, failed fulfillment and refunds. Resolve provider and marketplace evidence before any exposure.
4. Obtain explicit owner approval for production operations. Sequence approved data changes before dependent code. Keep listings and supplier spending disabled until each SKU, cost, rights, delivery, notification and payment check is signed off. Reconcile each order with net settled funds, returns and actual costs.
5. On drift or an operational mismatch stop new intake, checkout and purchasing, preserve provider events and reconcile in-flight work. Revert applications only to schema-compatible releases. Database recovery requires a separate reviewed restore decision.
