# QS-ONE-001 — Application dependency and acceptance register

Source authority: `quinceforge/quincestone` / `main`. Working candidate: PR #205. This is a migration register, not proof of runtime completion.

| Unit | Owner | Prerequisites | Complete outcome | Evidence required | Release treatment |
| --- | --- | --- | --- | --- | --- |
| ONE-001 | Repository / governance | Existing source and production baseline | Verified inventory, contract and enforced Quality regression | Exact SHA Quality + Artemis, owner sign-off | No runtime changes |
| ONE-002 | App Personal / Auth | Canonical Supabase Auth, authorized routes | Sign-up, recovery, session return, Personal orders and workspace choice | Auth E2E, two-user isolation, cross-domain redirects | Independent App release |
| ONE-003 | Core / API | Identity, domain contracts, RLS | Authorized events, idempotency, policy, execution and trace | DB migrations, security, negative authorization and retry tests | Backend gate |
| ONE-004 | Shop / Admin | Catalogue approval, pricing, Core, payment provider | Approved product to order, fulfillment, returns and support | Stripe test events, signed webhooks, order reconciliation, refund authority | Shop + controlled Admin |
| ONE-005 | Business / Edge | ONE-002, ONE-003 | Enquiry -> customer -> work -> human decision -> execution -> persistent outcome | Two-workspace denial, replay, review authority, runtime read-after-write | App and Edge |
| ONE-006 | Deals / Admin | ONE-002, ONE-003, payment and agreement state | Offer, negotiation, accepted terms, authorized execution and audit | State transitions, stale approval, tenant and payment tests | Deals + controlled Admin |
| ONE-007 | UI / Brand / Communications | Stable verified product routes | Accessible coherent QVS system, commercial opt-in, transactional messaging | Responsive widths, WCAG 2.2 AA, visual regression, email links | Per-app |
| ONE-008 | Corporate | Production-verified capabilities from ONE-002 to ONE-007 | Truthful institutional pages and service entry | Claim register, navigation, SEO, security, independent review | Corporate last |

## Work-unit gate
For each unit, capture baseline SHA, scope, test evidence, independent reviewer, intended deployment target, rollback and post-deploy results. Only exact final-source passing checks count. A draft PR, a READY preview, or a green earlier commit does not establish completion.

## Known current gaps
- PR #205 is broad; split into narrow independently reviewable releases instead of using a single all-app production promotion.
- Business six-area navigation and Overview exist as candidate source; hosted transaction and returning-session proof is missing.
- Shop cart and server checkout exist in source; signed payment-to-fulfillment and returns are not fully accepted.
- Account retirement requires password recovery, order continuity and cross-domain parity.
- Deals/Admin financial controls require transaction-specific acceptance.
- The global QVS/Forest design direction is approved, but production-wide palette migration is not.
- Corporate messaging must follow actual product proof.

## Evidence statuses
`PROPOSED` -> `SOURCE IMPLEMENTED` -> `CI VERIFIED` -> `RUNTIME VERIFIED` -> `INDEPENDENTLY ACCEPTED` -> `PRODUCTION VERIFIED`.

No operator may skip an evidence stage or claim a later stage from an earlier one. External approval or missing environment access is BLOCKED, not a fabricated PASS.
