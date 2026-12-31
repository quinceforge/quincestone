# QS-PROD-015.11 — single Corporate candidate and commercial admission boundary

## Source reconciliation

Canonical main: `aafc49850d8a7910c74931bc05bb64a26e6cd23f`. PR #230 head `b0cfc159eec91f6c5b7b99eea4f4079dd1e102f2` and PR #235 head `9ffdc954df31781f4d8993eb15188c877b99c55a` both passed their four exact-head workflows. The complete non-truncated Git trees were compared against their common ancestor `cc16ff87ad03373c82523584d47be8fdc8e4bc39`: 33 differing paths, nine changed on both sides (seven Vercel configuration files and the assessment UI and browser regression). #235 retains #230's answer-only payload, blank website, challenge and retry semantics and receipt-only status, extends the conversion handoff, and preserves the approved brand and existing deployment guard. Recommend #235 as the single review candidate; retain #230 without merge or closure pending owner disposition. Do not merge both independently.

Downloaded and checksum-verified prior Artemis archives:
- #230 run 52753368795, artifact 18240754273, SHA-256 af7c35c39e0db16345cdf8d650b527a7e82114bbea03430e16f43230e4dfa0cf.
- #235 run 52755979204, artifact 18242328403, SHA-256 90e4e9762ff867e15c5b657a77b5194865e6d04710873f8f9c7aac028c78c160.

Both reports bind the exact source/base/integration SHA, VERIFIED, acceptance=false. They are historical after any source edit.

## Commercial status versus authority

The legacy status endpoint provides only minimal provider session state, not proof that a signed-in customer owns a session or assessment. Checkout creation, booking, and protected report delivery remain closed/unqualified. A browser return or public receipt UUID must never unlock an account, engagement, report, workspace or consequential action. The status UI now isolates each session instance, discards late results from the former instance, rejects malformed and contradictory responses, displays generic failures and does not claim onboarding unlock from a payment status.

## Proposed paid Insight contract — not an active schema or authority grant

| Stage | Trusted authority | Required positive and negative evidence |
| --- | --- | --- |
| Intake | Canonical assessment gateway / service RPC | Confirmed receipt; stable retry identity; anonymous receipt does not grant ownership |
| Claim | Canonical Supabase Auth and explicit verified ownership binding | Verified identity; claim linked to the correct immutable assessment; cross-user, expired, reused, tampered and revoked claim denied |
| Review | Proposed operator-read/admin-only decision with atomic audit | Approved report contains reviewed evidence, recommendations and limitations; no browser score, operator approval, or unaudited terminal decision |
| Offer | Owner-approved commercial policy and server-side canonical offer | Explicit offer version, amount in integer minor units, currency, terms and entitlement policy; no unapproved live price, client-supplied amount or payment from a receipt alone |
| Checkout | Existing Stripe provider boundary with identity-bound server authorization | Test provider account, exact assessment/offer/customer binding, durable idempotency; no duplicate sessions or cross-assessment reuse |
| Reconciliation | Signed event, canonical payment ledger and atomic state transition | Exact provider account/mode/session/payment/amount/currency/purpose binding; replay, duplicate, wrong amount, mismatched metadata, terminal race and refund tests; no redirect authority |
| Report delivery | Canonical identity and approved-report entitlement check | Server derives identity, review state, and whether the approved offer requires reconciled payment; deny cross-user read, unreviewed report, unauthorized refund/revocation state and public receipt access |
| Operations | Authorized operator / administrator | Traceable follow-up; no external email, provider send or customer promise until configured and accepted |

Do not infer the paid offer scope, $49 pricing, free report entitlement, refund policy or payment-before-review order from prior UI. Owner must approve these choices and policy before an implementation activates access. Use one canonical Supabase project and the existing payment/identity authorities; do not introduce a second commerce ledger. #219 remains bound to its distinct recovery candidate SHA; #237 is a scoped checkout stack, not a production recovery authorization. Both are untouched here.

Before a hosted rehearsal: verify canonical project, migration lineage, backup/restore evidence, isolated provider accounts and credentials, protected exact source, rate limits, human decision provenance and rollback. No live transaction, customer report, hosted data write, migration, backup retry, deployment or merge authorized. Independent reviewer and owner acceptance remain required.
