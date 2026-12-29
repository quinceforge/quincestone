# QS-ONE-005 — Integrated Quincestone delivery register

Status: ACTIVE COORDINATION / RELEASE HOLD. No automatic merge, production migration or deployment.

## Canonical programme rules
- One canonical app repository: quinceforge/quincestone, main protected.
- Separate private recovery operations: quinceforge/quincestone-release.
- App at app.quincestone.com unifies Personal and authorized Business; standalone Account must not be reintroduced.
- Corporate web owns institutional discovery, Shop fixed-price commerce, Deals negotiated commerce, Admin internal authority.
- Supabase is canonical identity/tenant/data authority; Stripe is canonical payment processor and Quincestone database is the authoritative commerce ledger.
- QVS black/titanium/platinum institutional identity, controlled Forest commercial accents; approved imagery unchanged.
- Build for production readiness, but do not merge, migrate or deploy without independent exact-source acceptance and explicit owner authorization.

## Workstream register
| Track | Active source | Goal | Next gate | Status |
|---|---|---|---|---|
| A. Admin & Shop | draft PR #213 | Governed catalogue, atomic payments, five departments | Resolve 17 missing migration lineage and Stripe function collisions; exact CI | BLOCKED |
| B. Recovery | private draft PR #7 | Encrypted real backup and isolated restore | Exact app pin, migration manifest parity, independent review, owner one-time authorization | BLOCKED |
| C. Personal App | draft PR #214; prior PR #203 | Auth, profile, saved, orders, returns, support, notifications | Feature-to-route-to-RLS matrix and complete user journey | PARTIAL |
| D. Business App | draft PR #214; prior PR #212 | Workspace, Edge, demand, review, action, outcome | Multi-tenant fail-closed selector and demand-to-outcome E2E | PARTIAL |
| E. Corporate Web | draft PR #214; older Corporate PRs | Accurate public ecosystem, conversion, SEO, editorial | Route/content/design acceptance | PARTIAL |
| F. Supplier commerce | CJ PR #207, recovery pricing tests in #213 | CJ discovery/pricing; Alibaba RFQ evidence | Exact integration and license/security review, no live orders | PARTIAL |
| G. QVS system | shared packages/config and ui | Consistent approved brand, typography, navigation and accessibility | Resolve QVS 2 vs 3 docs/token discrepancy, visual test matrix | HOLD |
| H. Deals & Edge | existing separate PRs | Negotiated commerce and governed demand operations | Source/authorization dependency audit | NOT CERTIFIED |

## Dependency order
1. Secure database migration lineage and recovery evidence before any production commerce cutover.
2. Identity, membership and workspace isolation before Business operational writes.
3. Product publishing, payment integrity and fulfillment authority before live supplier orders.
4. Corporate links and claims must point only to capabilities independently verified as live.
5. QVS design and accessibility acceptance applies to every user-facing release, not a global redesign.
6. Merge only reviewed, accepted slices; use a controlled migration/release window and post-deploy smoke tests.

## Each track must report
- Owner/source PR and exact commit SHA
- Implemented, partial, blocked, missing features
- CI/test evidence (not just green badges), negative cases and browser/runtime proof
- Supabase migration/authorization effects
- Upstream OSS license and data ownership risks
- Independent reviewer verdict and explicit release authorization
- Next executable unit

## Immediate queue
1. Finish PR #214 exact-source CI; fix test failures.
2. Produce Personal and Business route/data/permission inventory and identify first full vertical slices.
3. Reconcile Corporate PRs and QVS acceptance without changing approved identity.
4. Repair #213 historical migration collisions, keeping the lineage guard active.
5. Align private release #7 and execute only approved recovery procedures.

No source is declared complete merely because a route, test file or draft PR exists.
