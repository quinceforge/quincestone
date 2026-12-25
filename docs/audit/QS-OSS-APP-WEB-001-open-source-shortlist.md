# QS-OSS-APP-WEB-001 — Open-source adoption shortlist (research only)

Date: 2026-12-25. No upstream source copied, dependencies installed, external services connected, or production changed.

## Adoption criteria
- First preserve Quincestone Supabase Auth/RLS, canonical workspace authority, Stripe payment ledger, QVS institutional identity, and existing Next.js App / Vite Corporate web.
- Distinguish adopting an upstream product (new backend, database and license) from adapting architecture or consuming a bounded API.
- Validate license at the exact upstream commit before any code reuse; evaluate AGPL network obligations, GPL distribution, source-available restrictions and paid features.
- Score exact feature coverage, migration complexity, tenancy/security, UX control, maintainability, deployment cost and upgrade path in isolated proofs.

## Business App candidates
- twentyhq/twenty — modern TypeScript/PostgreSQL CRM, configurable objects, records, pipelines. Candidate for CRM data model and workflow patterns, not a wholesale replacement of Supabase. Mostly AGPLv3 with exceptions; review exact license.
- frappe/erpnext — broad procurement, inventory, projects, accounting, supplier and operations workflows. GPLv3, Frappe/Python/MariaDB stack; large integration and data-authority cost. Best benchmark/reference or separately governed connector, not embedded Business OS.
- formbricks/formbricks — in-app/website surveys, demand qualification and customer feedback. AGPLv3 core plus enterprise code; explicitly restricts white-label/resale use. Evaluate integration/license before any use.
- calcom/cal.diy — self-hosted scheduling and booking. Verify feature scope and license; 2026 separation from hosted Cal.com excludes organization/team features.
- appsmithorg/appsmith — internal tool builder candidate for staff-only operational panels; license and current maintenance must be verified before adoption.

## Personal App candidates
- saleor/saleor — customers, order history, returns and commerce lifecycle; BSD-3-Clause core but a second commerce backend would conflict with canonical Supabase and Stripe. Use architecture and test patterns only unless an explicit migration decision is made.
- vendurehq/vendure — TypeScript commerce and customer APIs; GPLv3 core with licensing exceptions; useful B2B and order modeling benchmark, not a second live payment/order ledger.
- calcom/cal.diy — bounded appointment scheduling integration, not an entire Personal OS.
- Retain existing account/profile/order/return capabilities and finish end-to-end journeys rather than introducing an unrelated account provider.

## Corporate Web candidates
- payloadcms/payload — MIT, Next.js-native CMS and content workflow. Strong content-model benchmark, but existing Corporate uses Vite/React; adding Payload directly would change runtime/architecture. Prefer isolated API/authoring PoC.
- Directus — source-available MSCL license with commercial thresholds/competitive-use conditions; do not assume unrestricted open-source use. Potential external editorial API only after legal review.
- Astro — consider for static editorial/SEO patterns, not a mandatory rewrite of the existing Vite site.

## Priority experiments
1. Business CRM: Twenty schema/pipeline vs existing workspace and demand entities; mock adapter only.
2. Corporate CMS: Payload editorial content schema and approval workflow in separate disposable PoC, no production data.
3. Personal commerce: Saleor/Vendure customer lifecycle patterns vs current Supabase; compare behaviors/tests, no second commerce engine.
4. Scheduling/feedback: Cal.diy and Formbricks only after exact license and tenant isolation checks.

## Decision
Research shortlist only. No platform selected for wholesale adoption. Produce measurable proof-of-concept scorecards and independent review before any implementation.
