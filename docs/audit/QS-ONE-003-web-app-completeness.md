# QS-ONE-003 — Corporate and unified App completeness audit

Status: INCOMPLETE / production acceptance HOLD. This is a source inventory and prioritized implementation contract, not a claim that features are built or tested.

## Product ownership
- apps/web is the institutional public website: company, platform, solutions, opportunities, trust, research, corporate routing, conversion and clear entry into Shop, Deals and App. It must not host customer identity, commerce checkout or workspace authority.
- apps/app is the single authenticated experience for both Personal and Business. Personal is the default; Business appears only for authorized memberships. The deleted standalone Account Vercel project must not be reintroduced as a production dependency.
- apps/admin remains internal authority; apps/shop remains fixed-price commerce; apps/deals remains negotiated commerce.

## Verified repository evidence
- apps/app/README.md explicitly says unified Personal/Business is the target, not completed runtime parity.
- App Business OS architecture enumerates workspaces, customers, demand, interactions, Edge, opportunities, assessments, knowledge, policies, workflows, Human Review, actions, outcomes, calendar, commerce operations, analytics, integrations and settings.
- Open App PR: QS-ONE-002 addresses only fail-closed workspace selection for zero/one/multiple workspaces, not the full App.
- Another open App PR covers signup, password recovery, Personal shell, orders and a scoped Business inbox, but its own description excludes hosted email delivery and final deployment proof.
- Corporate web has separate open PRs for ecosystem routing, brand identity and elite institutional pages; no full integrated production acceptance has been established.
- QVS design authority needs reconciliation: docs/03_DESIGN_SYSTEM.md describes QVS 2.0 while packages/config/src/brand.css declares QVS 3.0. Approved institutional black/titanium/platinum and controlled Forest commercial surfaces remain the target.

## Required Personal App verticals — do not mark complete without evidence
1. Canonical signup, sign-in, verification, recovery, sessions, profile, security and settings.
2. Saved items, addresses, orders, returns, payment-method references, notifications and support.
3. Personal opportunities, purchasing confidence and continuity from Shop/Deals, only where genuinely supported.
4. Accessible responsive shell, empty/loading/error states, and actual authorized data read/write.

## Required Business App verticals — do not mark complete without evidence
1. Workspace creation, membership, roles, isolation and fail-closed switching.
2. Business setup, service catalogue, supplier/customer records and durable configuration.
3. Edge installation, demand intake, qualification, inbox, human review and authorized action execution.
4. Outcomes, audit trail, workflows, knowledge, integrations, analytics and recurring operational return.
5. Procurement/commerce/Deals handoffs with explicit bounded authority.
6. Negative cross-tenant tests, permissions, persistence and real end-to-end journey proof.

## Corporate web release requirements
- Exact public routes, sitemap, SEO/canonical host, product entry points and mobile navigation.
- QVS visual acceptance, approved imagery preservation, responsive and keyboard tests.
- Honest content: no advertising, supplier, payment or Business OS capability claimed as live until verified.

## Execution order
A. Keep PR #213 payment/migration lineage blocker independent of App/Web feature development.
B. Establish a full Personal + Business feature-to-route-to-data-to-test matrix, marking implemented/partial/missing.
C. Reconcile QS-ONE-002 and existing App feature PRs without wholesale merging stale branches.
D. Audit Corporate route, brand and conversion PRs against current main.
E. Build thin complete end-to-end Personal and Business journeys, then expand verified capabilities.
F. Require independent exact-source acceptance and explicit owner authorization for production migration/deploy.

No merge, production deployment or hosted database mutation is authorized by this document.
