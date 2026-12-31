> Historical evidence archived from PR #232 at b50330fae7ace1d4e9bdb30b9fc9e3244b2823a7. The observations below describe checks reported on 2026-12-29, not current production verification. Do not treat as deployment approval or run its SQL against hosted systems without separate authorization.

# QS-PROD-015.4 — public-intake release qualification

Date: 2026-12-29. Canonical main: b856602209dd8935717d9adbca1a24387ffd4f7a (remote compared identical). Corporate candidate #230: 923b11240a344dcb42b5e7c4f24aa2cce7f7ec1d. Integrated commercial candidate #219: f713762a611c5c9606a7cb761838885eecacc6bb. Insight candidate #216: 0f53c7c4409114fa97ba6542a896f665763eab97.

## Assigned outcome and scope

Qualify one canonical public submission boundary for Corporate contact, implementation and assessment; preserve authorized operator review and Shop sourcing compatibility. This unit is metadata evidence and source reconciliation only. No hosted migration, privilege change, test submission, customer record access, payment, deployment, merge, or product publication. No new provider/project or API-funded dispatch.

## Reproduced hosted evidence

Authenticated Supabase project names were verified before SELECT-only catalogue inspection: canonical production `quincestone` and separate `quincestone dev`. Both healthy, PostgreSQL 17. No customer tables were queried for rows. The companion [preflight SQL](sql/QS-PROD-015.4-public-intake-preflight.sql) executed successfully on both environments.

| Metadata gate | Production | Dev |
|---|---|---|
| Three tables with RLS | PASS | PASS |
| No anonymous reads | PASS | PASS |
| No direct public-role writes | FAIL | PASS |
| No anonymous insert into assessment authority fields | FAIL | PASS |
| Operator SELECT table grant | FAIL | PASS |
| Operator SELECT policy present | PASS | PASS |
| Structured assessment JSONB columns | FAIL | PASS |
| Intake RPC returns UUID | FAIL | PASS |
| Intake RPC empty search path | FAIL | PASS |
| Intake RPC execution for anon and authenticated | FAIL | PASS |

Production 3/10; Dev 10/10 **metadata only**. Function behavior, RLS effectiveness under real roles, concurrency and hosted customer journeys are not demonstrated by this check. This is not a security approval of Dev.

### New blocking authority finding

Production has table-level anonymous INSERT on the three intake tables. The assessment insert policy checks an empty honeypot only. Catalogue column privileges extend to server-owned identity, timing, status and review metadata; existing constraints do not establish reviewer authority. Treat this as critical integrity exposure until repaired. No exploit or record inspection was attempted. Production also has the operator-filtered SELECT policy but lacks an authenticated SELECT grant, so the existing operator queue read contract cannot be assumed operational. The existing review decision function is restricted to authenticated callers and uses an empty search path in both hosted environments; this alone does not validate its behavior.

## Reconciliation: do not promote the pending SQL or Dev verbatim

- Main `supabase/migrations_pending/20260913100000_edge_assessment_runtime.sql` is not a safe production migration. It performs privileged inserts, lacks durable retry identity and meaningful server input controls, and its proposed status vocabulary differs from the applied `20260913131725_assessment_human_review_control_plane.sql` (which includes rejected).
- Actual Dev RPC validates selected fields and stores a preliminary report with unverified provenance, but requires the structured assessment field as a JSON **string**. Corporate #230 now sends an object. Dev's function also calls `private.is_reserved_discovery_message(text)`, a dependency present in Dev and absent in production. Neither copying it nor running the pending migration is a qualified remedy.
- Corporate #230 sends a short assessment summary as message; main Admin assessment queue parses message as JSON for preliminary answers/report. The queue consumer must read canonical structured evidence or deterministically fall back for legacy rows. No client score becomes reviewed evidence.
- #216 introduces `insight_answers`, a separate assessment RPC and hardened operator review contract; it must be reconciled to one canonical assessment model, not deployed as a competing source of truth. It also narrows legacy assessment insert columns and restores the authenticated SELECT grant under the existing operator policy.
- #221 was integrated into #219 (not main). Its Shop contact fallback depends on anonymous direct contact insert only when RPC is missing. Remove that retiring fallback once the compatible governed contact route exists, and verify the current production Shop caller before revocation. #231 checkout remains unrelated.

## Implementation and release sequence (blocked until separately qualified)

1. Prepare a focused remediation migration in a disposable, restoration-backed database using the canonical migration tool. First close unauthorized assessment authority-field writes, preserve any strictly necessary legacy intake columns temporarily, and verify the restricted operator SELECT contract and review/audit boundary. Never grant broad data access to resolve a queue error. Independently verify unaffected live caller compatibility before any hosted permission change.
2. Implement a single bounded intake authority: exact kind and key allowlists, normalized bounded text and email, HTTP(S) URL validation, strict JSON types and versioned answer fields, honeypot, no public control of identity or reviewer fields. Treat preliminary scores/recommendations as unverified or derive them server-side; retain existing terminal state vocabulary and review history. A deliberate backwards-compatible string/object transition may be needed for older deployed clients; reject malformed shapes.
3. Add durable per-attempt idempotency with an opaque high-entropy client retry key, request identity binding and atomic insert/receipt; mismatched reuse fails without revealing PII. Apply server-authoritative abuse controls with bounded storage and retention; a honeypot or browser debounce alone is not a rate limiter. Ensure failures are explicit and preserve the form. Do not use an identifier as authorization.
4. Remove legacy direct public table insert privileges after testing all callers and staged rollout. Keep RLS, narrow grants, explicit function execute ACLs, schema-qualified access, no public reads or writes outside the governed boundary, and no caller-supplied review authority. If privileged code is necessary, use least-privileged internal authority and a deliberately exposed, audited entry point.
5. Reconcile Admin structured evidence display and #216 human review decision requirements with #230 and #219. Verify with fresh disposable migration replay, production-shape isolated restoration, negative privilege tests under anon/ordinary authenticated/operator roles, malformed and oversized payload tests, exact one receipt under concurrent retries, mismatched-key rejection, abuse limits, terminal decisions, audit atomicity, failure/recovery, and hosted protected non-production browser-to-database-to-operator receipt. Verify existing scheduling and Shop enquiry compatibility and independently accept the exact integrated SHA. No live charges/emails or customer records used as test data.
6. Production promotion is a distinct owner-authorized release: fresh recovery evidence, reviewed backwards-compatible rollout and rollback, exact-head CI and independent Artemis acceptance, then separately authorized migration/release. Do not route production clients to Dev. Do not restore unsafe broad grants as a default rollback.

## Verdict

VERIFIED: observed metadata and source incompatibilities. BLOCKED: production public intake and operator read qualification, security remediation, disposable runtime replay, hosted journey proof, independent human acceptance, migration and deployment. This audit contains no migration or code activation; reverting the documentation and read-only query has no runtime effect. Full repository checks require exact-head CI; local database tooling is absent. No self-certification.
