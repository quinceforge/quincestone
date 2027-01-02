# QS-APP-012 — consolidated App release qualification checklist

This is a source candidate and release checklist, not authorization or proof of deployment.

## Verified lineage at preparation

- #243 (workspace, customer, opportunity and negotiation foundation) is merged into integration/qs-unified-001 at 06b14d499e1ae76a4531d753ea011cb527704e13. Its exact branch head 2f5974fb7cc9252e05b95204bb8228f87d9ad1c8 compares to that merge commit with zero file changes.
- #240 remains open/draft targeting main. The integration branch is the current consolidation target; preserve the separate Shop recovery candidate.
- #244 agreement review head da716b58fb7c1d4b67307a91ea88be65285f0003: quality, database and lineage passed.
- #245 sandbox payments head f1872c022905450fa0c9768ff51dc8e2ddd7d76c: quality, database, lineage and Shop browser journeys passed.
- #246 execution head 5d1613d977868730dca2619d82e49c55063e69a1: quality, database and lineage passed (runs 52905876053, 52905876048, 52905876028). Admin/Shop production preflight was skipped, not passed.
- Consolidate the entire #244–#246 source chain plus #011 financial intelligence into one draft targeting integration/qs-unified-001. Preserve earlier PRs for traceability until independent acceptance and operator decision on disposition. No earlier branch, main or production state is rewritten.

## Functional source scope

Personal/Business switching, canonical customer demand and CRM pipeline, QDE negotiation, immutable agreement review, sandbox invoice/Checkout/receipt, workspace projects/tasks/milestones/internal review, versioned text records, explicit counterparty progress acknowledgement, expense approval/settlement records, budget revisions and financial planning/attention reports.

## Hard release gates (not passed by this checklist)

1. Exact consolidated head CI, full migration replay, security checks and independent Artemis acceptance. Reconcile with integration and main if either moves.
2. Review canonical hosted Dev vs production schema and recovery evidence; no production migration based on a draft. Authorize and verify Dev-only application of migrations, Edge functions, grant parity, isolation and role changes.
3. Hosted E2E: signup/reset/session handoff; Personal/Business switching; customer intake; opportunity to deal; two party acknowledgement; isolated Stripe sandbox checkout and signature reconciliation; project creation and assigned task review; counterparty progress access; finance expense review and currency separation. Test failure/negative journeys and responsive widths; no credentials in evidence.
4. Real-commercial release gap: verified legal execution and signing authority, tax-compliant real invoice issuance, merchant/payment responsibility, live Stripe payment/refund/dispute and payout policy, verified delivery acceptance and revenue/net settlement. Never promote sandbox or merely acknowledged records. File attachment storage, role invitations, external notifications and automation dispatch are additionally unqualified.
5. Independent release owner approval of exact SHA, migration order, rollback, configuration, Vercel project/domain mapping and production contract. Preserve legacy Account routes until parity proof. No automatic feature activation.
6. After explicit release approval only: merge consolidated candidate into integration, rerun CI, reconcile #240 to main; qualify separately before any actual merge/migration/deployment. Verify app.quincestone.com and api.quincestone.com for exact deployment SHA, TLS, auth and runtime; preserve Shop/Deals/Corporate/Admin custom-domain boundaries. Record health and rollback evidence separately.

A green source check never establishes hosted connection or real payment readiness. This unit remains partially qualified until those gates are observed.
