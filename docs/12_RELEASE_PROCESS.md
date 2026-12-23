# Quincestone — Release Process

## Source authority

Remote `main` in [`quinceforge/quincestone`](https://github.com/quinceforge/quincestone) is the canonical source authority. Substantive changes use focused branches and pull requests. QS-AUDIT-002 verified remote `main` on 2026-11-26 at `4597086726f3afa0facc9042affaba8d4b3ca67a`. T01 reconfirmed that ref. The source check establishes the inspected revision.

## Status and evidence

Use the [canonical architecture status definitions](00_COMPANY_ARCHITECTURE.md#status-language) and [repository instructions](../AGENTS.md).

| Status | Required evidence or meaning |
|---|---|
| **IMPLEMENTED** | Source exists in the inspected revision. Record the repository, commit and relevant paths. |
| **CONFIGURED** | Project or provider configuration was directly inspected. Record the target and observation date. |
| **DEPLOYED** | A provider reports that the artifact, schema or function exists. Record the exact version or SHA, environment and provider evidence. |
| **CONNECTED** | An authenticated provider connection was inspected. Record the integration and inspection scope. |
| **VERIFIED** | Exact deployed behavior or state was directly tested. Record the target, version, date, journey or state tested, and result. |
| **PLANNED** | Approved future architecture without complete implementation. |
| **DEFERRED** | Intentionally postponed. |
| **BLOCKED** | Missing authority, access or evidence prevents completion. |
| **SUPERSEDED** | Retained history that is no longer authoritative. |

Use `production` as the environment qualifier for **VERIFIED** runtime evidence. Historical uses of “Live” retain their recorded meaning and provenance. Stripe live mode describes an account mode. Repository source verification, local checks, provider configuration, authenticated connections, artifacts and runtime tests each establish only their observed scope. The audited SHA has no production deployment or production runtime verification recorded here. See [deployment evidence](09_DEPLOYMENT_AND_ENVIRONMENTS.md) and the [provider register](11_PROVIDER_REGISTER.md).

## Accountable roles

| Area | Accountable role |
|---|---|
| Architecture and repository source authority | Architecture owner |
| Release evidence and exact-SHA runtime records | Release owner |
| Provider configuration and connection evidence | Provider owner |
| Account entry point and customer ownership | Identity owner |
| Branch protection and required CI checks | Repository administrator |

Individual reviewer assignments are pending confirmation by the human owner. Architecture and release reviewers must approve the governance changes and disposition of historical references before merge.

## Open decisions

| Decision | Separate approval and evidence required |
|---|---|
| Canonical Account entry point | Identity owner approval of the operational entry point after reviewing the architecture and observed cross-product paths. |
| Account and Business OS customer ownership | Identity and architecture owner approval of personal and workspace customer responsibilities, including authorization and compatibility boundaries. |
| Main branch protection | Repository administrator approval after inspecting current protection and agreeing the intended policy. |
| Required CI checks | Repository administrator and release owner approval of the checks to enforce after confirming their current names and behavior. |
| Current Vercel deployment evidence | Release owner approval to reconcile project, environment, commit, deployment status and domain evidence. |
| Provider configuration and runtime verification | Provider and release owner approval of the inspection scope, environment and exact journeys to verify. |

Each decision remains open. Approval of these documentation changes does not approve a routing, repository setting, provider or deployment change.

## QS-ONE-001 complete-work release interlock

For every assigned engineering unit, record the intended **end-to-end customer outcome**, affected applications, exact baseline and final SHAs, exclusions, test plan, operational failure paths, independent reviewer, deployment target and rollback before declaring it complete.

A completed source commit is not a completed task. Completion requires all applicable exact-final-SHA checks, intended-environment runtime evidence, accessibility and responsive proof, preserved security/payment/tenant boundaries, independent Artemis plus human acceptance, updated documentation and post-deploy verification if production release was authorized.

An operator may repair quality, UX, testing and maintainability defects discovered **within the assigned authorized scope**, but cannot use a quality-improvement mandate to expand live financial operations, permissions, migrations or destructive changes. If any gate is unavailable or pending, report PARTIAL PASS or BLOCKED with concrete evidence; never declare PASS. The canonical scope and evidence checklist is [QS-ONE-001](QS-ONE-001-consolidation-and-completion-governance.md).

## Required gate

For a production-facing change:

- inspect the diff;
- run the repository quality gate;
- verify database/security changes when applicable;
- obtain a successful Vercel deployment for the exact release commit when applicable;
- verify the preview/runtime behavior;
- merge the PR;
- verify the resulting `main` deployment;
- verify the production domain separately.

A previous successful deployment of an earlier commit does not verify a later commit.

## Engineering sequence

`INSPECT REALITY → DEFINE AUTHORITY → MODEL STATE → IMPLEMENT VERTICALLY → VERIFY EVIDENCE → DOCUMENT TRUTH → RELEASE SAFELY → LEARN FROM OUTCOMES`

Before implementation, identify the canonical owner, entities, state transitions, failure/retry/idempotency behavior and Human Review boundary. A feature is complete only when its experience, server authorization/validation, persistence, events, operational surface, authorized provider action, outcome, trace and verification are complete where applicable.

Failure is a first-class state: validation, authentication, authorization, network, timeout, server, persistence, duplicates, provider rejection, webhook replay, partial completion, retry, recovery, evidence and terminal failure must be intentional. Preserve valuable completed user input when a final request fails.

## Commerce release work order

1. **Admin-to-Shop publishing.** Follow the [Admin publishing workflow](../apps/admin/README.md#governed-product-publishing) and verify draft creation, editing, preview and publication as a platform admin. Try the same publication request as an operator, a signed-in customer and an anonymous visitor. Confirm a failed audit rolls back publication, a retry records one publication, and Shop lists the exact approved descriptions, media and minor-unit variant prices. Compare the target migration ledger to both `supabase/migrations` and `supabase/migrations_pending`. If the pending Commerce OS gate is active, include its economics, inventory, fulfillment and evidence requirements.
2. **Five departments.** Use the [commerce department and DRIVE price contract](07_COMMERCE_ARCHITECTURE.md#shop-departments-and-drive-price-authority). Verify the legacy Home and Pet aliases, all canonical URLs and the original IDs and variant prices before and after migration. Check the five approved DRIVE amounts against verified variant SKUs. Keep product launch gates active during backfill.
3. **Payment integrity.** [PR #177](https://github.com/quinceforge/quincestone/pull/177) reconciles [#144](https://github.com/quinceforge/quincestone/pull/144) and [#142](https://github.com/quinceforge/quincestone/pull/142). Follow the [payment architecture](commerce/payment-architecture.md) for Stripe and database ownership. Verify payment lookup ownership, valid and invalid signatures, retries, duplicate and concurrent delivery, and an injected partial-write failure that rolls back state and returns a retryable response.
4. **Customer journeys and release.** Browse, search, filter, select a variant and check out in an approved development environment as a guest and through the App sign-in flow. Verify the order return and the signed-in customer's order and payment history. Record the exact application SHA, Supabase migration ledger, Storage policies, and Stripe test-mode webhook outcomes. Obtain separate authorization for merge, permission changes, production migrations and deployment.

Run `pnpm check` and `scripts/db/replay-migrations.sh` against an empty local Supabase database using a loopback `DATABASE_URL`. The replay script applies tracked migrations, runs rollback-only SQL fixtures and exercises eight-worker concurrency scenarios. The [One Quincestone Backend](03_ONE_QUINCESTONE_BACKEND.md) and [provider register](11_PROVIDER_REGISTER.md) govern the approved target.

The current Shop checkout creates guest orders from the submitted email. Account history resolves ownership through `commerce_customers.auth_user_id` and `commerce_orders.customer_id`. The signed-in checkout acceptance check must prove that linkage through a verified session. An email match is insufficient. The local browser workflow used stand-ins for Supabase HTTP services and Stripe. Provider verification needs an approved non-production Supabase environment with a platform administrator and two test customer identities, plus a Stripe test-mode key and webhook signing secret.

## Safety

Never bypass a failed deployment check by claiming source existence is deployment success. Never create synthetic production records to prove a workflow. Never perform live financial or irreversible external actions during verification unless explicitly authorized.
