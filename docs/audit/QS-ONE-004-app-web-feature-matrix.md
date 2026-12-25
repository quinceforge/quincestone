# QS-ONE-004 — Personal, Business and Corporate completeness matrix

Status: SOURCE AUDIT IN PROGRESS. Created independently from current main; no merges, deployments, migrations or live transactions.

## Evidence and limits
- apps/app/README.md says unified Personal/Business is the target, not completed runtime parity.
- Main apps/app/src/app/page.tsx redirects authenticated users to /account.
- Main apps/app/src/app/account/page.tsx reads customer, order and saved-product data.
- Main apps/app/src/app/account/orders/page.tsx exists.
- Separate open PR #203 proposes authenticated Personal/Business App changes; its own description excludes hosted email delivery and production proof.
- Separate open PR #212 proposes fail-closed workspace selection for zero/one/multiple memberships; it is not the whole Business App.
- Corporate apps/web is a Vite/React institutional surface, not a substitute for Shop or App. PR #152 proposes ecosystem and routing fixes.
- Existence of a route, component or PR does NOT prove that its end-to-end function is built, authorized, persisted, or released.

## Personal — acceptance matrix
| Journey | Current source evidence | Certification required |
|---|---|---|
| Identity, sign-in, signup, recovery | Partial implementations and PR #203 | hosted delivery, PKCE, session, reset, negative tests |
| Overview | /account source reads customer, orders and saved | persisted reads, loading/error/empty |
| Orders | /account/orders source exists | authorization, payment and order continuity |
| Returns/refunds | Not independently verified | authorized request, state, customer visibility |
| Saved products | overview source reads saved | create/delete and tenant/user isolation |
| Addresses, payments, support, notifications | Not independently verified | full route-to-RPC-to-RLS-to-UI tests |
| Personal opportunities | Not independently verified | truthful discovery, consent and data boundaries |

## Business — acceptance matrix
| Journey | Current source evidence | Certification required |
|---|---|---|
| Workspace selection | PR #212 candidate | zero/one/many membership and negative cross-tenant |
| Business setup | architectural target | persistence and owner/member roles |
| Edge installation and demand | architectural target | authorized install, intake and tenant isolation |
| Qualification, inbox, human review | partial candidate work | decision routing and audit |
| Authorized action execution | not certified | idempotency, policy, result persistence |
| Outcomes, return, analytics | not certified | end-to-end demand-to-outcome continuity |
| Procurement and supplier handoffs | CJ and commerce candidates separate | explicit human gates, no unapproved orders |

## Corporate — acceptance matrix
| Area | Evidence | Certification required |
|---|---|---|
| Institutional routing | apps/web, PR #152 | canonical host, sitemap, SEO and product links |
| Content and offers | corporate site | truthful availability and conversion paths |
| QVS identity | shared brand.css and UI primitives | approved palette, responsive, typography, accessibility |
| Mobile experience | not certified | keyboard, 390/430/768/1024/1280/1440 viewport tests |

## Implementation sequencing
1. Run an exact-source route and module inventory, then classify implemented/partial/missing with links to code and tests.
2. Independently reconcile PR #212 (workspace isolation) and PR #203 (Personal/Business features), preserving main and existing PRs.
3. Recover the first complete Personal journey (auth -> account -> saved/order -> return) with persistent negative tests.
4. Recover the first complete Business journey (workspace -> Edge -> demand -> human decision -> action -> outcome).
5. Audit Corporate PR #152 and other open web work against main, preserving approved imagery and QVS identity.
6. Run full cross-surface CI and independently review exact heads before any authorized production release.

No completion claim or production approval is implied by this matrix.
