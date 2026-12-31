# QS-OSS-APP-001 — Quincestone App open-source adoption audit (initial)

Status: **review-only**. This document does not authorize copying third-party code, schema changes, merges, migrations, or deployment. Based on upstream repository LICENSE/package metadata inspected 2026-12-30. Revalidate licenses at exact pinned upstream commit before adoption.

## Baseline

Quincestone App uses Next.js 16, React 19, pnpm monorepo, Supabase Auth and workspace membership authorization. Existing App has Personal Account and Business workspace shells; the Customer-to-Revenue journey is not yet complete. Keep canonical Supabase backend, QVS visual identity, current audit/recovery controls, and workspace RLS.

## Candidate disposition

| Source | Verified source path / license | Reuse decision | Integration constraint |
|---|---|---|---|
| Twenty CRM | `twentyhq/twenty/packages/twenty-ui` package declares MIT; root LICENSE says most other code AGPLv3, with enterprise exceptions | **Evaluate selected MIT UI components**, otherwise reference CRM interaction patterns only | No direct copy of AGPL CRM modules into proprietary App without legal review; React/design token dependency audit required |
| Medusa | `medusajs/medusa/LICENSE` identifies MIT core and separately licensed Enterprise Edition | **Study order, returns, workflow and test patterns**; consider narrowly licensed reusable utilities after dependency audit | No wholesale commerce engine replacement; preserve existing Supabase/Stripe transaction authority |
| Cal.diy | `calcom/cal.diy/LICENSE` declares MIT | **Reference booking/availability behavior** for later service scheduling | Avoid importing its identity, database or full monorepo; inspect individual file headers and transitive licenses |
| Formbricks | `formbricks/formbricks/packages/survey-ui` declares MIT; repository root identifies AGPL outside exceptions | **Evaluate MIT survey UI** for Business Discovery | No AGPL server-side survey implementation; verify compatibility with Quincestone form state and accessibility |

## Implementation priority

1. **P0, no third-party copy:** Complete native workspace-aware Customer → Opportunity → Proposal → Agreement → Work → Invoice → Outcome vertical slice. Define RLS/permission and persistence contracts first; no fabricated records.
2. **P1:** Audit Twenty MIT UI components and Formbricks MIT survey UI at exact file/package level; only adopt where QVS-compatible and smaller than native implementation.
3. **P2:** Adapt Medusa's MIT-eligible transaction testing patterns without replacing canonical commerce state or payment reconciliation.
4. **P3:** Consider Cal.diy scheduling after verified service-workflow acceptance.

## Acceptance gates

- Exact upstream commit, path, copyright and license notices documented for every copied file; retain required attribution.
- Dependency tree and Node/pnpm/React compatibility confirmed, including package peer dependencies and server/client boundaries.
- Independent security review: no privilege bypass, cross-workspace data leakage, untrusted inbound events, or second source of truth.
- Quincestone CI, App typecheck, accessibility, browser journey, RLS and transactional tests pass on exact candidate head.
- No source import or production deployment until owner approves a concrete adoption list and acceptance evidence.

## Initial outcome

**Recommendation:** reuse design and test patterns first; prioritize a working native service-business journey over installing full CRM/ERP stacks. No claimed engineering savings until concrete file-level estimates and integration tests are available.
