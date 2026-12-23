# QS-APP-003 — Business OS competitor-to-source gap matrix

Status: SOURCE AUDIT / RUNTIME ACCEPTANCE PENDING
Repository: quinceforge/quincestone
Inspected source: PR #205
Production changes: none

## Benchmarks and interpretation
- Palantir Foundry: linked business objects, decisions and operational action, not disconnected dashboards.
- ChatGPT Business: useful natural-language work, shared knowledge and collaboration, with authorization.
- Salesforce / HubSpot: customer history, lead-to-revenue lifecycle and follow-up.
- ServiceNow: requests, assigned work, approvals, exceptions and durable status.
- Shopify: ordinary commercial operations, orders, products and fulfillment.

These are product-pattern comparisons, not claims of access to proprietary internals.

## Source evidence
- apps/app/src/app/page.tsx: authenticated entry redirects to /account.
- apps/app/src/app/account/page.tsx: Personal overview, order state and shortcuts.
- apps/app/src/app/account/businesses/page.tsx: business directory and create-business form.
- apps/app/src/app/account/layout.tsx: authenticated membership-derived business entry.
- apps/app/src/app/business/[workspace]/page.tsx: authorized Business overview and setup state.
- apps/app/src/app/(app)/layout.tsx: separate technical AppShell and membership gate.
- apps/app/src/components/app-shell.tsx: Operate / Govern / Platform navigation.
- apps/app/src/lib/workspace-context.ts: absent explicit slug, selects first workspace membership.
- apps/app/src/app/api/human-reviews/[id]/route.ts: owner/admin review mutation boundary.
- supabase/functions/_shared/edge-pipeline.ts: intake classification and idempotency key.
- supabase/functions/execute-action/index.ts: execution/provider runtime.
- packages/config/src/brand.css: canonical QVS; do not migrate global theme.

## Capability status
| Capability | Source status | Runtime proof | Priority |
| --- | --- | --- | --- |
| Identity / sign-in / Personal | Implemented | Password recovery and session return need proof | P0 |
| Business creation and onboarding | Implemented in part | Persistent end-to-end setup needed | P0 |
| Multi-workspace selection | Partial: first-membership fallback | Explicit selection and isolation needed | P0 |
| Customer identity / intake | Implemented substrate | Hosted duplicate/retry and persistent history needed | P0 |
| Human Review | API authorization exists | Full decision-to-action trace needed | P0 |
| Action execution | Executor exists | Provider, retry and outcome proof needed | P0 |
| Unified customer CRM | Not established as one workflow | Not verified | P1 |
| Work assignments / follow-ups | Partial workflow substrate | Not verified | P1 |
| Natural-language assistant | Not established as a complete product | Not verified | P1 |
| Connected business ontology | Tables and events exist | Cross-object UX not established | P1 |
| Quotes / payments / fulfillment | Separate commerce boundaries exist | Business service integration not verified | P1 |
| Analytics / forecasting | Analytics architecture exists | Customer outcome metrics not verified | P1 |
| Industry operating templates | Not established | Not verified | P2 |
| Subscription / usage billing | Not verified | Not verified | P2 |

## Release 1: one complete operating loop
Account -> authorized Business workspace -> setup -> Edge installation -> real demand -> customer and enquiry -> qualification -> assigned work -> human decision -> authorized execution -> outcome -> persistent return.

Acceptance requires one real, repeatable Dev-only vertical slice, no cross-tenant data leakage, replay-safe intake, recorded actor authority, error recovery and read-after-write confirmation.

## Experience architecture
Main Business navigation should be Overview, Customers, Work, Commerce (when enabled), Intelligence, Settings. Keep Edge, knowledge, policy, integrations and audit as capabilities within these areas, with deep links preserved. Avoid merging Personal and Business authority. Workspace selection must be explicit when multiple memberships exist.

## Next engineering actions
1. Audit complete Business route tree and reconcile the two shells; do not change permissions.
2. Inspect hosted Dev membership and setup, without touching production.
3. Verify transactional intake, retry replay and customer association.
4. Verify owner/admin Human Review -> authorized execution -> outcome persistence.
5. Test sign-in/password recovery and return-to-workspace.
6. Build a single truthful end-to-end vehicle-service pilot, then improve CRM and revenue workflows.
7. Capture responsive, keyboard, contrast and independent Artemis evidence.
8. Only then update Corporate marketing capability claims.

## Current verdict
PARTIAL PASS for source foundation. BLOCKED for complete Business production acceptance until hosted runtime evidence and independent human review. No production changes.
