# QS-PROD-011 — Failed migration-lineage check: exact blocker

CI run: 51721638055 (failure correctly detected). Current candidate 72 migration blobs; historical release-pinned e1e5d7308622034b2516d872e65ac88f34fa555b has 89. 72 shared blobs identical, 17 absent, zero modified. Do not disable the check.

Missing paths:
- 20261120120000_stripe_webhook_event_ledger.sql
- 20261121130000_stripe_webhook_atomic_reconciliation.sql
- 20261206150000_revoke_unused_api_role_table_privileges.sql
- 20261207020000_edge_intake_processing_state.sql
- 20261207020100_edge_installation_rate_limits.sql
- 20261219121751_qs_build_007_workspace_member_read_contract.sql
- 20261219130748_qs_build_007_customer_email_contract.sql
- 20261220003700_edge_atomic_customer_intake.sql
- 20261220024500_governed_human_review_decision.sql
- 20261220030522_edge_runtime_service_column_privileges.sql
- 20261220060031_edge_actor_bound_app_receipt.sql
- 20261221011555_harden_action_execution_retry_gate.sql
- 20261221035849_edge_discovery_invited_intake.sql
- 20261221041328_admin_platform_audit_api_write_boundary.sql
- 20261221144121_workspace_api_anon_boundary.sql
- 20261221163747_payment_terminal_event_integrity.sql
- 20261221181203_payment_binding_integrity.sql

## Important collision
The missing 20261121130000 migration defines public.process_stripe_webhook_event(jsonb), and the 20261221163747 migration replaces it. The recovery branch separately defines that function in 20261207011000_payment_reconciliation_rpc.sql. Blindly copying the historical migrations would alter the payment implementation and could supersede the recovered function. The 20261221181203 migration also changes private payment binding semantics. A deliberate final-authority decision is required.

## Required remediation
1. Review all 17 migrations in order and map dependencies against the current branch, including Edge, Workspace and Admin grants.
2. Decide a single authoritative Stripe event ledger/RPC lineage and forward-only corrective migration sequence; never silently replace verified functions.
3. Reconcile missing migrations with current main security and application consumers; run disposable replay and negative tests.
4. Preserve exact blob-identity lineage check and block release until zero unexplained missing files and successful CI.
5. Independently review exact source, production recovery and owner approval before any merge or deployment.

Status: BLOCKED, source-only audit. No production changes.
