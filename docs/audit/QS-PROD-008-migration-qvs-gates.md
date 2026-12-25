# QS-PROD-008 — Migration divergence and QVS design acceptance

Status: HOLD. Source audit only. No merge, deployment, production migration, or design migration authorized.

## Migration reconciliation evidence
- Release workflow historical app pin: e1e5d7308622034b2516d872e65ac88f34fa555b.
- Current Admin/Shop candidate comparison target: 57d6b3954a100d7f91858658a30a7b04ada11869.
- GitHub comparison: DIVERGED, candidate 64 commits ahead and 214 behind old release pin. This is NOT a linear upgrade.
- Ten recovered SQL migration files appear in the comparison, covering authority, product authoring, canonical departments, supplier/media, Stripe event ledger and reconciliation.
- Historical release manifest: 89 migration blobs. Current candidate disposable replay: 72 migrations. Counts alone cannot establish compatible lineage.
- Do not re-pin the release workflow, cherry-pick migration files, or merge application history until full path+SHA manifest comparison and migration version conflict detection are complete.

## QVS design concern
- docs/03_DESIGN_SYSTEM.md calls QVS 2.0 canonical, while packages/config/src/brand.css declares QVS 3.0 canonical lock.
- The live CSS token authority includes near-black carbon surfaces and high-visibility green accent. Approved institutional direction is black/titanium/platinum, with Forest restricted to controlled commercial surfaces. This requires explicit token-by-token acceptance; documentation cannot override an unreviewed design migration.
- packages/ui provides shared primitives, but no standalone packages/design-system manifest exists at this source revision.
- Production experience acceptance must test Admin and Shop typography, responsive layout, spacing, forms, keyboard focus, reduced motion, color contrast, payment hierarchy and QVS surface separation.
- Do not alter brand tokens, regenerate approved imagery, or globally migrate colors as part of payment recovery.

## Required next gates
1. Generate sorted full migration path and content-hash manifests for both exact commits; classify shared, missing, changed and conflicting version IDs.
2. Review historical release guard's exact pin and reconcile its expected migration ledger to the selected final app candidate.
3. Run fresh disposable migration and SQL regression tests for the reconciled source.
4. Establish an explicit QVS version decision and capture exact-source rendered Admin/Shop screenshots and accessibility evidence.
5. Require independent approval and separate owner production authorization.

Release decision: HOLD.
