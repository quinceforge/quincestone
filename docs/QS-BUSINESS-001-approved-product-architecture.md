# QS-BUSINESS-001 — Approved Business OS product architecture and market needs

**Decision:** Approved product direction; not a statement that all capabilities are shipped.
**Authority:** Quincestone Business within the unified App; Core retains authorization and execution.
**Source:** quinceforge/quincestone. **Release:** no production migration or publication authorized.

## Purpose and customer
Quincestone helps small and growing businesses become professionally organized, commercially connected and operationally capable. The primary customer is a service operator, independent merchant, distributor or growing organization that needs more than a website but does not want several disconnected enterprise systems.

The first repeatable pilot is a vehicle-service business. Its workflows are an initial configuration, not a hard-coded industry limitation.

## Prioritized business needs
| Priority | Need | Target capability | Product owner |
| --- | --- | --- | --- |
| P0 | Lost customer enquiries | Capture, deduplicate, qualify, assign, follow up and record outcome | Business Customers / Work, Edge intake |
| P0 | Work without accountability | Ownership, deadlines, escalation, review, completion evidence | Business Work, Core workflow |
| P0 | Complex setup | Guided identity, business profile, services, team, installation and first successful intake | Business Settings / onboarding |
| P1 | Fragmented customer history | Customer timeline, conversations, leads, appointments, quotes and follow-ups | Business Customers |
| P1 | Revenue without cash visibility | Quotes, invoices, paid/unpaid state, expenses, reconciliation and cash-flow views | Business Commerce & Finance |
| P1 | Disconnected software and knowledge | Governed connectors, records, knowledge and operational context | Business Intelligence / Settings |
| P1 | Trust and supplier uncertainty | Verified evidence, sourcing requests, supplier qualification and status | Opportunities, Deals, Business |
| P1 | Lack of owner-independent procedures | Knowledge, assignments, approval and review history | Business Work / Intelligence |
| P1 | Unclear customer service progress | Customer-visible status and service completion evidence | Personal + Business |
| P2 | Industry complexity | Reusable operating templates | Business configuration |
| P2 | Financing documentation | Exportable verified business records; no lending promise | Business Finance |
| P2 | Cross-border procurement | Supplier documentation, quotes, milestones and partner approvals | Deals and Opportunities |

These are product priorities and hypotheses, not claims of statistically verified global demand or guaranteed commercial results. Validate willingness to pay and regulatory obligations per market.

## Business navigation contract
- **Overview:** priorities, urgent requests, approvals, operating and revenue signals, recent outcomes.
- **Customers:** identity, customer timeline, enquiries, leads, conversations, appointments, quotes, follow-ups.
- **Work:** requests, tasks, assignment, due dates, approvals, Human Review, execution and evidence.
- **Commerce & Finance:** products/services, quotes, invoices, authorized payments, expenses, reconciliation, orders and fulfillment. Display only enabled capabilities.
- **Intelligence:** permission-aware knowledge, questions, recommendations, policy explanations and supervised automation. Do not promise an autonomous agent before proof.
- **Settings:** profile, onboarding, members, roles, Edge installation, integrations, policy, subscriptions, audit.

These are navigational groups, not six new databases or independently authorized modules. Preserve existing deep links while migrating.

## Required first complete operating loop
Authenticated Personal -> explicit authorized workspace selection -> business setup -> Edge installation -> real customer demand -> customer and interaction record -> qualification -> assigned work -> owner/admin review -> authorized action -> provider result -> persistent outcome and audit -> returning session.

Every transition requires an owner, durable state, observable error and recovery behavior. Use transactional customer intake and stable idempotency keys. No replay may create duplicate customer/work/execution side effects. Human approval is never inferred from AI classification.

## Architectural ownership
- Personal: identity, customer relationship, account orders and support.
- Business: workspace operating experience, customer and work records, commercial operations and permissions.
- Edge/Core: intake, policy, knowledge, recommendations, workflow, review, execution, outcomes and trace.
- Shop: fixed-price catalogue, cart, checkout, fulfillment and order authority.
- Deals: negotiated terms, offers, agreements and approvals.
- Admin: platform-only publication, payments governance, supplier review and audit.
- Supabase: one canonical backend with server-enforced RLS, membership and transactional authority.
- Stripe: approved payment infrastructure; no duplicate ledger or unapproved regulated financial product.

## Commercial model to validate
1. Recurring Business OS subscription for operating features and enabled integrations.
2. Managed setup, website, workflow and integration services.
3. Authorized sourcing, procurement and commercial coordination with transparent terms.

Do not activate billing, publish prices, create subscriptions or charge customers solely because this model is approved for exploration.

## Product truth and marketing
Maintain capability statuses: PROPOSED, SOURCE IMPLEMENTED, DEV VERIFIED, PRODUCTION VERIFIED, PAID PILOT VERIFIED. Corporate may claim only what the evidence supports; distinguish pilots and examples from real customer outcomes.

## Release and independent acceptance
- Verify auth and password recovery; tenant isolation and explicit workspace selection.
- Dev-only end-to-end intake, retry/replay, human review, execution, persistence, returning session.
- Test cross-workspace denial, role restrictions, CSRF/session validation, provider failures, idempotency and audit.
- Certify mobile/desktop, accessibility, performance and all main navigation paths.
- Obtain Artemis exact-source evidence plus separate human review and explicit release authorization.
- No production database, payments, publishing, destructive operations or global design migration without separate approval.

**Verdict:** APPROVED PRODUCT DIRECTION / IMPLEMENTATION PARTIAL / PRODUCTION ACCEPTANCE BLOCKED.
