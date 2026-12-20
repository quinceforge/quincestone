# Edge discovery readiness — PR #187 reconciliation
Status: IMPLEMENTED source candidate, production activation BLOCKED.
2026-12-20. Baseline PR #187 head 9239ad5a0a641281e745ca49668bb79eae3d3990, stacked on #186; main 490afc78a465afff89bcfa807f7dd740e0d81c22. Keep #185 strategy and #186 publication/payment prerequisites. This is discovery intake only; no checkout, distribution, autonomous crawling, ranking, payment or provider activation.
 
## Vertical contract
- Corporate Edge /edge/discovery is a public pre-engagement tool. The business may enter evidence plus public product JSONL. Feed data stays local; bounded summary only is submitted. Free readiness summary uses the existing checklist and local format results without requiring contact details, consent, RPC calls or a subscription; it excludes raw records and evidence text.
- The report is merchant-supplied, unverified, no computed authority; only human review can approve a next step.
- Candidate RPC uses existing assessment_requests, default human_review, an opaque UUID for exact retry, enforce allowlist and bounded inputs, no public reads.
- Existing Admin queue already parses message.answers and message.report. Operator selection requires both the existing RLS policy and authenticated SELECT grant.
- The SQL source is deliberately a release candidate outside tracked migrations, pending Supabase CLI generation, disposable PostgreSQL replay, rate-control and independent acceptance. Do not run on production.
- Real provider feed submission remains subject to #187 original catalogue publication gates and jurisdiction/eligibility. No externally supplied merchant catalogue is treated as Shop stock.

## Live read-only evidence
- quincestone production: assessment_requests and decide_assessment_review exist; submit_public_form does not; authenticated has no table SELECT grant even though operator RLS policy exists. anon has broad INSERT. This is a pre-existing release gap, not repaired on hosted database.
- quincestone dev: assessment_requests exists but neither submit_public_form nor decide_assessment_review exists; anon INSERT and authenticated SELECT grants absent. Dev schema must reconcile with tracked migrations before pilot.
- Do not apply Quincestone migration to a misidentified project; reconcile the approved non-production route and exact migration ledger first.
- Remote full clone blocked by TLS trust chain; local checkout and complete pnpm check unavailable. Use exact candidate CI and independent reviewer.

## Merchant pilot
Scope pilot selection only after the merchant confirms a real public website, authorized catalogue, verified target markets/currency and source of stock/prices. Record separately agreed paid scope and acceptance criteria. No claims of rankings, acceptance, payment or commerce outcomes are made. Customer identities, private commercial terms and outreach records are not stored in this public source repository.

Required gates: exact-head CI, independent review, disposable PostgreSQL SQL fixtures (authorization, duplicate matching/conflict with concurrent calls, direct-column bypass, malformed input), canonical Dev schema and runtime, browser accessibility/mobile/error retry, durable abuse control, explicit production release approval.


## Verification runner reconciliation
- Canonical main quality uses GitHub-hosted ubuntu-24.04, pinned checkout, read-only permissions, and pnpm check. The old Blacksmith runner remains on the stacked ancestry; reuse the main quality job verbatim in this candidate. No change to main or parent PR #186.
- Call the isolated PostgreSQL workflow from the recognized quality workflow using the explicit PR head SHA. The fixture checks exact Git HEAD before any SQL. Resolve service container ID only in step-scoped env. Run the existing authorization tests plus two independent connections using the same request UUID, asserting exactly one unapproved row.
- The fixture intentionally runs on disposable PostgreSQL without hosted credentials. On exact prior candidate 72417caa3eab001f40328abc3f6f92fe16c8cf16, quality run #695 (50575744032), fixture job 156057616549 passed migrations, negative authorization tests and concurrent retry persistence. Full quality job 156057616825 failed web lint at discovery-readiness-page.test.tsx on an undefined DOM type name. Corrected the test to assert the rendered textarea value through the existing jest-dom matcher, with independent engine checks. Repeat the whole exact-head workflow; a successful isolated replay does not replace full Supabase/Dev schema and abuse-control acceptance.


## Durable ingress guard candidate (not activated)
- Private fixed UTC-hour counter table and atomic upsert-trigger enforce 60 accepted assessment rows/hour globally and 5/hour per normalized email across both the legacy direct form and discovery RPC. The quota table contains counters and deterministic pseudonymous hashes, not merchant records; RLS and no browser grants; prune expired buckets after 48 hours on successful inserts.
- Same UUID retry checks the canonical stored payload under a transaction lock before insertion and quota allocation; a different payload conflicts. Anonymous direct legacy inserts preserve normal text/JSON, but cannot spoof the reserved discovery envelope, including escaped JSON keys/values.
- Disposable fixtures exercise shared per-email/global limits, exact retry after exhaustion, reserved envelope bypass, ordinary legacy form, and counter read denial. Limits are fixed-window and not identity verification: distributed traffic can exhaust the global allowance; trusted ingress bot defense/load monitoring and Dev ledger/runtime validation remain release gates.
- Run #696 passed disposable replay; web tests hit missing jest-dom matchers on this branch. Use Testing Library queries and native disabled attribute assertions with standard Vitest matchers; no global test configuration or dependency change.

- Exact candidate 790eef153257eeaf19a2a3804ba3f9ed1564b86c, run #697: disposable PostgreSQL quota, RLS, retry and adversarial fixture succeeded; all 14 discovery engine tests and four discovery component tests passed. Full quality failed only on TS7053 widening of normalized observation state in the summary order/action maps. Explicitly annotated the normalized state as Observation["state"] without changing runtime behavior; repeat all gates.

## Independent acceptance remediation
- Read-only independent reviewer evaluated ac33400e6c69dfb59824a566e4f7384142a0b3eb: ACCEPT the bounded local checker and disposable PostgreSQL intake only; BLOCK the complete vertical slice and live activation. Run #700 quality tests used a synthetic PR merge with the current parent; isolated database fixture checked the raw candidate SHA.
- Inherited public and private generic audit functions are administrator-only. Do not widen them. Candidate now restricts review to caller-bound active platform operators, validates decisions, serializes via row lock, writes a fixed assessment audit event atomically, rejects changed terminal decisions, and returns an exact same actor/decision retry without duplicate events. Generic audit authority remains administrator-only. Fixture replays the tracked audit and public authority wrapper migrations plus checks ordinary user denial, operator decision, audit identity, exact retry, terminal mutation denial and injected audit-write rollback.
- Browser must confirm the returned UUID exactly matches the in-flight UUID (reject absent, malformed and different references). Combined escaped evidence exceeding the shared message limit produces explicit PT422 with preserved entries.
- The existing public RPC and direct legacy intake can bypass website-only bot controls. Trusted ingress must cover the actual Supabase public API, not just the UI; do not activate the candidate while direct bypass remains. Legacy web submit_public_form currently has no active hosted counterpart; reconcile the pending (not replay-safe) migration with actual existing forms and active schema.
- Owner authorized the existing quincestone dev project solely as an isolated exception and an independent review. The Dev catalog currently lacks the assessment decision and public role/audit RPCs; its distinct ledger requires targeted reconciliation. Dev preview configuration uses branch-scoped publishable credentials; no hosted schema or data writes yet. Do not merge stacked #185/#186/#187 or deploy to production without their respective independent gates.
