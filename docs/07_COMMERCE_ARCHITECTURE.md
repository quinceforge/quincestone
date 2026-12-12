# Quincestone — Commerce Architecture

Shop and Deals retain separate experience ownership while sharing canonical people, organizations, products where applicable, orders/deals, payment reconciliation, provider executions, events, outcomes, and audit foundations in the one `quincestone` Supabase backend. See [One Quincestone Backend](03_ONE_QUINCESTONE_BACKEND.md).

## Purpose

Quincestone Shop is the fixed-price product experience for discovering, validating, sourcing, selling, fulfilling and learning from products. It is one product within the wider Quincestone ecosystem.

Quincestone Deals / QDE is the peer negotiated-commerce product. Deals owns buyer intent, seller offers, terms, counteroffers, agreement and negotiated transaction. Neither Shop nor Deals is subordinate to the Business OS.

## Public surface

`shop.quincestone.com` is the standalone public commerce surface served by `apps/shop`. Corporate `apps/web` owns no catalog, product, bag or checkout routes.

## Customer flow

```text
Customer
  ↓
shop.quincestone.com
  ↓
Catalog / Pricing / Cart
  ↓
Server-authoritative checkout
  ↓
Stripe
  ↓
Signed payment event
  ↓
Order
  ↓
Human-reviewed fulfillment
  ↓
Tracking / Delivery
  ↓
Returns / Support / Retention
```

The browser never becomes the authority for price, discount, payment state, order state, refund state, fulfillment state, supplier cost, inventory authority or administrative permissions.

QDE follows `Intent → Offer → Terms → Counteroffer → Agreement → Transaction → Fulfillment → Outcome`. Agreement, transaction and payment states are server-authoritative; Quincestone Core owns governed execution, while QDE owns the deal experience.

## Product lifecycle

```text
RESEARCH
→ SOURCING
→ SUPPLIER_SELECTED
→ SAMPLE_ORDERED
→ SAMPLE_RECEIVED
→ QA
→ ECONOMICS_REVIEW
→ APPROVED
→ READY
→ ACTIVE
```

Interruption states are `REVISE`, `PAUSED`, `REJECTED` and `ARCHIVED`.

A product cannot become active/published until the launch gate confirms sourcing, exact SKU, approved sample, quality/functional/packaging pass, media rights, economics, shipping terms, returns/warranty, price, content and final decision readiness, plus an active priced variant. Database publication enforcement makes this a system rule rather than documentation.

## Data authority

The production-shaped schema includes customers, addresses, products, variants, inventory, media rights, suppliers, supplier mappings, product QA, carts, discounts, bundles, orders, immutable order lines, payments, fulfillments, returns, refunds and commerce audit events.

Supplier costs, quotes, MOQ, supplier SKUs and QA evidence are internal operational data and are never returned by the public catalog.

## First ten candidates

The first ten requested products are seeded as internal `RESEARCH` records only. No price, stock, review, media, supplier relationship, delivery promise or specification is fabricated. Their records exist to give operations a controlled place to enter verified sourcing evidence.

## Checkout

`apps/shop/api/commerce-checkout.ts` recalculates sellability and price from database state before creating a Stripe Checkout Session. The checkout session is linked to a pending order and payment record.

`apps/shop/api/commerce-webhook.ts` verifies the Stripe signature and delegates to one transaction for the durable event ledger, payment, order, fulfillment and refunds. Shop acknowledges a committed terminal ledger state. See the [payment architecture](commerce/payment-architecture.md) for state authority and reconciliation rules.

The implementation returns a configuration error when required server secrets are absent rather than silently falling back to client-side authority.

## Fulfillment

V1 does not automatically place supplier orders. A paid order creates a `FULFILLMENT_REQUIRED` record for human review. Future supplier/3PL integrations can attach behind that boundary without changing customer-facing authority.

## Media

Public media must live under Quincestone-controlled storage/CDN and carry approved rights/publication state. Restricted or unverified supplier media cannot enter the public catalog.

## Operations

`apps/admin` is the private control plane. Commerce operations require independent platform operator/admin authority and expose product launch gates, orders, fulfillment queues and return queues. Workspace membership is not sufficient authority.

## Current truthful state

The first ten records are candidates, not active products. The public catalog therefore remains empty until the sourcing gates pass. An empty verified catalog is an acceptable production state; fabricated inventory is not.

## Shop departments and DRIVE price authority

The canonical departments are DRIVE (`drive`), HOME (`home`), PET (`pet`), TRAVEL (`travel`), and WORK (`work`). Existing `companion` and `home-outdoor` records map to PET and HOME. Shop accepts both legacy keys during rollout and redirects the old department paths.

| DRIVE product | Approved selling price | NGN minor units |
| --- | ---: | ---: |
| 4K Dual Dash Camera | ₦179,900 | 17,990,000 |
| Jump Starter | ₦119,900 | 11,990,000 |
| Tyre Inflator | ₦69,900 | 6,990,000 |
| TPMS | ₦79,900 | 7,990,000 |
| OBD2 Scanner | ₦199,900 | 19,990,000 |

Shop and checkout read prices from approved variant records. Use the table to reconcile confirmed SKUs with the approved figures. The department migration updates collection keys and has no price writes.

The pending portfolio migration seeds a 5,900-minor-unit USD target for the OBD2 candidate. Reconcile that economics record against the approved NGN price before activating the pending Commerce OS gates. A calculated margin passes independently of its separate approval flag.
