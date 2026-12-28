# QS-ONE-001 — One Quincestone consolidation and complete-work governance

**Status:** APPROVED OPERATING MANDATE; this document establishes a rule, not evidence that every product has been completed.
**Canonical source:** `quinceforge/quincestone` / `main`.
**Implementation method:** incremental, independently reviewable release units; preserve canonical Supabase and the QVS brand.
**Production:** requires independent acceptance and explicit release authorization.

## 1. Product architecture and disposition

| Surface | Responsibility | Treatment | First acceptance outcome |
| --- | --- | --- | --- |
| `apps/web` | Corporate identity, opportunities and product truth | KEEP; complete last | Claims link to verified product capability |
| `apps/shop` | Five departments; fixed-price discovery and purchase | COMPLETE | Product -> price -> checkout -> signed payment -> order -> fulfillment -> support |
| `apps/app` | One Personal identity and authorized Business contexts | CONSOLIDATE + COMPLETE | Session -> Personal -> explicit Business -> enquiry -> review -> execution -> persistent return |
| `apps/deals` | Negotiated offers, agreements and transaction state | COMPLETE after shared Core | Request -> offer -> counteroffer -> accepted terms -> authorized outcome |
| `apps/admin` | Platform-only supplier, product, financial and risk controls | KEEP + COMPLETE | Approved publication and auditable operational exception |
| `apps/api` | Versioned, governed external access to shared services | CONSOLIDATE | Contract, auth, idempotency, rate limit and audit tests |
| `packages/*` | Shared tokens, contracts, UI and domain utilities | CONSOLIDATE | No undocumented cross-app imports or competing authority |
| `supabase/*` | Canonical data, RLS, migrations, events and transactions | PRESERVE + VERIFY | Replay-safe, tenant-isolated, permissioned state |
| Legacy Account | Transitional identity/domain compatibility | RETIRE only after parity | No broken login, password recovery, order access or deep links |
| Duplicate shells and foundational CSS | Competing UI structure | CONSOLIDATE incrementally | One accessible, context-aware experience |
| Unverified AI, lending, escrow or global logistics claims | Not proven services | DEFER | No public or product claim until independently verified |

This is a *source-based programme classification*, not a claim that the whole repository or hosted runtime has passed.

## 2. Definition of an assigned unit

Before editing, record: objective, customer outcome, exact scope and exclusions, affected paths, dependencies, baseline commit, environment, authorization, acceptance tests, rollback and evidence location. Decompose broad requests into independently finishable units with an explicit completion criterion. Never hide a larger unfinished programme behind a narrow successful commit.

**One unit is complete only when:**
1. The customer outcome works end-to-end on the intended environment, not merely in source.
2. The code is implemented, cleaned, tested and reviewed against adjacent routes and failure paths.
3. Existing security, tenant isolation, payment, publication and audit contracts remain intact.
4. Build, typecheck, lint, unit/integration tests and applicable database tests pass at the **exact final source SHA**.
5. Applicable responsive, keyboard, WCAG and visual tests pass; no fabricated evidence or synthetic production customer records.
6. Artemis evidence is recorded and an independent reviewer approves; the implementer cannot self-certify. For QS-ONE-029, apply the [solo-founder review protocol](QS-ART-007.md) only after its documented adoption. Preserve owner acceptance, mandatory external review and separate production authorization.
7. A production task is deployed to the approved target, verified after deployment, and has a tested rollback path.
8. Documentation and product truth are updated; no known P0/P1 defects remain in the assigned scope.
9. The completion report links exact commit, PR, test runs, environment, deployment, independent verdict and remaining limitations.

**A failed, queued, absent or stale check is not a PASS.** A preview READY state is not a production acceptance. If external approval, access, provider failure or a usage limit prevents completion, report **BLOCKED** with exact evidence and next action, never "completed". Do not claim continuous background execution without a running automation or persistent agent.

## 3. Quality improvement beyond the literal task

When the assigned implementation is inadequate, fix defects and UX friction *within the authorized scope*: empty/error/loading states, accessibility, mobile behavior, keyboard navigation, data accuracy, unsafe defaults, test gaps, duplicated code and confusing wording. Prefer existing shared primitives. Material scope expansion, new payments, new permissions, new external side effects or new production data migrations require separate authorization.

## 4. Work-in-progress and reporting discipline

- Do not send a **completion verdict** while required checks are pending. Intermediate status may be reported honestly if execution cannot continue in the current tool session.
- Use exactly one of `PASS`, `PARTIAL PASS` or `BLOCKED`, with the assigned scope explicitly named.
- `PASS`: all relevant acceptance gates satisfied for that precise unit.
- `PARTIAL PASS`: verified subset delivered but full outcome is incomplete; enumerate gaps.
- `BLOCKED`: essential external dependency or gate prevents continuation; provide unblocking action.
- Separate code committed, deployed, runtime verified, independently accepted and production released.
- Do not merge broad PRs or mark them ready based only on a documentation or styling change.
- Keep work in narrow PRs where possible; preserve existing PR #205 until it can be safely decomposed and reconciled.

## 5. Canonical implementation sequence

1. QS-ONE-001: inventory, ownership, release contract and governance.
2. QS-ONE-002: identity, Personal and explicit authorized workspace selection.
3. QS-ONE-003: shared Core, API, RLS, event and idempotency contract tests.
4. QS-ONE-004: Shop customer-to-delivery acceptance.
5. QS-ONE-005: Business enquiry-to-persistent-outcome acceptance.
6. QS-ONE-006: Deals and Admin approval, transaction and audit acceptance.
7. QS-ONE-007: QVS shared experience, accessibility, responsive and communications.
8. QS-ONE-008: Corporate truth, staged per-app release and post-release verification.

Dependencies can overlap only when independently safe. No global big-bang migration.

## 6. Immutable authority boundaries

- One canonical Supabase backend and Auth authority; do not create duplicate domain ledgers.
- Shop fixed-price commerce, Deals negotiated commerce, Admin platform controls and Business workspace operations are separate.
- Stripe webhook verification, server-authoritative pricing, idempotency, supplier/product publication approval, refund permission and audit are mandatory.
- Edge can recommend and prepare; human/policy authorization controls consequential execution.
- Human Review is the explicit, auditable decision boundary for consequential actions: only authorized workspace actors may approve or reject proposals, and approval alone does not bypass execution-time authorization, policy checks, tenant isolation or idempotency.
- QVS black/titanium/platinum remains master; Forest is opt-in commercial; no global palette migration.
- Retired Blacksmith must not be reactivated.
- Do not execute destructive operations, production migrations, payments or live product changes without separate approval.

## 7. Evidence template

```text
Unit / outcome:
Baseline SHA / final SHA:
Affected apps and contracts:
Implementation and improvement beyond request:
Build / lint / typecheck / tests / database:
Responsive / accessibility / security:
Independent Artemis evidence and human reviewer:
Environment and production deployment:
Post-deploy verification / rollback:
Verdict: PASS | PARTIAL PASS | BLOCKED
Unresolved issues and exact next action:
```

## 8. Current baseline, not release approval

Previous source work established App Personal/Business routes, Shop catalogue/cart/checkout, Deals, Admin and Core boundaries; the broad PR #205 remains a candidate. QS-APP-005 and QS-BUSINESS-001 documented approved Business improvements. Reverify every check at the final SHA and verify actual production aliases before declaring acceptance.
