# QS-PROD-005 — Exact-source recovery and release clearance

Status: HOLD — evidence reconciliation only, no production execution.
Application candidate PR #213: commit 295b45f058c0523c2215423a6afb841ba42e7db0 at preparation.
Private release PR #7: qs-release-007/real-logical-recovery at b0c89e1f44a00fcc9622e436734a922d531c0d29.
Historical release run: 50927853944, 7/7 jobs successful for the earlier pinned application revision e1e5d7308622034b2516d872e65ac88f34fa555b.

## Findings
- The private release PR #7 has no submitted approving review.
- The 7/7 historical result certifies synthetic recovery fixtures, not an actual independently accepted production logical backup/restore.
- Release PR #7 is pinned to an older application SHA, not the current Admin/Shop candidate.
- Current production has 62 tracked migrations, 20 private products, 10 variants, 11 content records and 10 QA records; no orders or payments were observed on 2026-12-25.
- Production taxonomy remains legacy (drive, travel, companion, home-outdoor). Candidate migration introduces (drive, home, pet, travel, work).
- No production mutation, credentials, or release dispatch authorized.

## Required clearance
1. Independently review the exact private release PR #7 head, protected environment, backup encryption/custody and restore procedure.
2. Re-pin release evidence to the accepted final application SHA and migration set; rerun credential-free guard and synthetic recovery tests.
3. Obtain explicit owner approval for a one-time real production backup and isolated restore rehearsal. Never run without authorization.
4. Compare product and relation inventory before/after on an isolated production-schema clone, including all 20 product records and the 10 variants, 11 content, 10 QA relationships.
5. Complete Admin/Shop end-to-end acceptance, payment failure injection and independent review.
6. Prepare exact-commit migration plan, rollback/forward-fix procedures, and explicit separate owner production migration/deployment approval.

Release verdict: HOLD. Passing automated checks do not constitute independent human approval.
