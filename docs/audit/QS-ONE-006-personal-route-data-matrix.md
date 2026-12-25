# QS-ONE-006 — Personal route-to-data acceptance inventory

Status: source-level audit only. No claim of full user journey certification.

| Personal capability | Verified route | Data/module | Source-level conclusion |
|---|---|---|---|
| Home/overview | apps/app/src/app/account/page.tsx | account/customer, account/orders, account/saved | Implemented read composition; runtime unverified |
| Orders | apps/app/src/app/account/orders/page.tsx | account/orders | Route and server data module exist; checkout-to-order E2E unverified |
| Returns | apps/app/src/app/account/orders/returns/page.tsx | account/returns | Read-only state; request creation/approval not certified |
| Saved products | apps/app/src/app/account/saved/page.tsx | account/saved | Read module and page exist; add/remove workflow needs certification |
| Addresses | apps/app/src/app/account/addresses/page.tsx | account/addresses | Read and action surfaces exist; authorization/validation tests needed |
| Support | apps/app/src/app/account/support/page.tsx | account/support | Support route and data module exist; submit/response continuity unverified |
| Notifications | apps/app/src/app/account/notifications/page.tsx | account/notifications | Preferences route exists; delivery and opt-out effects unverified |

## Priority complete journey
Authenticated session -> /account -> saved products -> Shop published product -> checkout -> order detail -> return/support -> persistent next visit.

## Required tests
- Unauthenticated access fails closed; user A cannot read user B's orders, addresses, saved items or support.
- Empty, unavailable, unauthorized and loaded states distinguish truthfully.
- Checkout/order/payment state derives from canonical Supabase/Stripe only.
- Address and notification actions verify user-scoped mutation and persistence.
- Return requests and customer support must have verified authorization and lifecycle before claiming completion.
- Responsive QVS, keyboard, focus and screen-reader acceptance.

## Business and Corporate parallel track
Business: inspect actual workspace, Edge, inbox, review, action and outcome routes against their authorization and persistence tests. Corporate: reconcile current apps/web routes and PR #152 without importing retired Account URLs or unapproved QVS changes.

No production deployment, merge, schema change or external integration is authorized.
