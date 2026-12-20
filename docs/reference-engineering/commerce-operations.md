# Reference engineering: commerce operations

Scope: inventory, locations and reservations; stock counts; suppliers and purchase
orders; fulfillment and returns; operational exceptions. Each section reads one
public reference, records what transfers to Quincestone, and links the evidence in
this repository. No code, schema or text was copied from any reference.

Status words follow [the canonical architecture](../00_COMPANY_ARCHITECTURE.md).
Everything below is **IMPLEMENTED** in migrations `20261207070000` to
`20261207073000` and exercised by the SQL harness in `supabase/tests`. Hosted
database state is **BLOCKED** (no provider access from this workstream) and nothing
here is **DEPLOYED**.

## 1. Medusa inventory and reservations

### Source and evidence

- Inventory concepts: https://docs.medusajs.com/resources/commerce-modules/inventory/concepts
- Inventory module overview: https://docs.medusajs.com/resources/commerce-modules/inventory
- License (MIT): https://github.com/medusajs/medusa/blob/develop/LICENSE

### Observed architecture or workflow

An inventory item has one inventory level per stock location. A level carries
`stocked_quantity`, `reserved_quantity` and `incoming_quantity`; availability is
stocked minus reserved. Reservation items are separate records per item and
location, created when an order is placed and removable when a purchase is not
completed in time.

### Transferable principle

Keep stock per location, keep reservations as first-class rows rather than a bare
counter, and compute availability as on hand minus reserved at the location level.

### Quincestone current implementation

`commerce_inventory_levels` holds `on_hand`, `reserved` and a generated `available`
per variant and location, with `reserved <= on_hand` enforced by a check
constraint. `commerce_inventory_reservations` holds one row per order line,
variant and location with status `active`, `converted`, `fulfilled` or `released`.
The legacy `commerce_inventory` table is now a projection of active, sellable
locations and is not writable by any API role.

### Gap

Before this change Quincestone had one per-variant `available` number that
operators could edit directly, no locations, and no reservation, so checkout
compared a read against a number that another checkout could consume at the same
time.

### Proposed correction

Reserve at checkout (Medusa reserves at order placement). Quincestone creates the
order in `pending_payment` before payment, so the hold is taken then, with an
expiry, and is converted on payment capture.

### Implementation evidence

- `supabase/migrations/20261207070000_commerce_inventory_ledger.sql`
- `supabase/migrations/20261207071000_commerce_inventory_reservations.sql`
- `apps/shop/api/commerce-checkout.ts` calls `commerce_reserve_order_inventory`
  after persisting order lines and before creating the Stripe session.

### Acceptance tests

- `supabase/tests/commerce_inventory_reservations.sql`: atomic reserve, split
  across locations, insufficient stock leaves no partial hold, expiry, release
  reasons, capture conversion, refund hook, reconciliation.
- `supabase/tests/concurrency/inventory_last_units`: eight concurrent checkout
  sessions for three units yield exactly three holds and no oversell.
- `apps/shop/test/commerce-checkout.test.ts`: reservation runs before Stripe and an
  `insufficient` result returns 409 with no Stripe call.

### Licensing and security constraints

MIT documentation was read for concepts only. Reservation commands are
`service_role` only; customers and anonymous callers cannot reserve or release.

## 2. Saleor stock allocation and reservation

### Source and evidence

- Stock allocation: https://docs.saleor.io/developer/stock/stock-allocation
- Stock reservation: https://docs.saleor.io/developer/stock/stock-reservation
- Stock overview: https://docs.saleor.io/developer/stock/overview
- License (BSD-3-Clause): https://github.com/saleor/saleor/blob/main/LICENSE

### Observed architecture or workflow

Saleor allocates order lines to warehouse stocks at checkout completion using a
channel strategy: by warehouse sorting order, or by highest stock. If one warehouse
cannot cover a line, several allocations are created; if no stock covers it the API
returns `INSUFFICIENT_STOCK`. Optional reservations hold stock for a configured
number of minutes so that the first completed checkout does not starve others that
started earlier.

### Transferable principle

Deterministic allocation order, multi-location split for one line, an explicit
insufficient result instead of an error page, and time-bounded holds.

### Quincestone current implementation

`private.commerce_allocate_order_item` allocates by `allocation_priority`, then
location id, across active sellable locations, splitting a line when needed. Levels
are locked in variant then location order to avoid deadlocks.
`commerce_reserve_order_inventory` runs all lines in one subtransaction and
returns `reserved`, `insufficient` (with a shortfall list) or `not_required`
(supplier-fulfilled lines only). Holds default to 30 minutes, bounded 5 to 120.

### Gap

The Stripe Checkout Session `expires_at` is not yet aligned with the 30 minute
hold. That belongs to the payment workstream (`owenshenry/payment-reconciliation`)
and is **DEFERRED** here. A scheduled sweeper for expired holds is not configured;
holds are expired lazily on every reserve call and by an operator command.
Scheduling is **DEFERRED**.

### Proposed correction

Set the Stripe session expiry to the hold expiry in the payment workstream, and
schedule `commerce_expire_inventory_reservations` once a scheduler is approved.

### Implementation evidence

- `supabase/migrations/20261207071000_commerce_inventory_reservations.sql`
- `apps/admin/src/app/commerce/operations/page.tsx` exposes "Release expired holds".

### Acceptance tests

- `supabase/tests/commerce_inventory_reservations.sql`
- `supabase/tests/concurrency/inventory_last_units`

### Licensing and security constraints

BSD documentation was read for concepts only. Capture after a hold has lapsed
never fails the payment: it allocates again if stock exists and otherwise raises a
critical `capture_without_reservation` exception for a human.

## 3. Odoo Community purchase and inventory

### Source and evidence

- Purchase: https://www.odoo.com/documentation/17.0/applications/inventory_and_mrp/purchase.html
- Inventory: https://www.odoo.com/documentation/17.0/applications/inventory_and_mrp/inventory.html

### Observed architecture or workflow

A request for quotation becomes a confirmed purchase order with lines; goods are
received against the order, possibly in several receipts, and each validated
receipt moves stock into a location. Inventory adjustments record counted
quantities and post the difference as a stock move, so quantities are always
explained by moves.

### Transferable principle

Stock changes only through append-only moves with a business reference. Counts
post a delta rather than overwriting. Receipts are partial, bounded by ordered
quantity, and idempotent.

### Quincestone current implementation

`commerce_inventory_movements` is append-only and unique on reference type,
reference id, variant and location, which makes every posting command idempotent.
A trigger applies each movement to its level. `commerce_record_inventory_count`
refuses counts below reserved stock and raises `negative_stock_attempt`; other
differences post a `count_adjustment` and raise `count_discrepancy`. Purchase
orders move `draft` to `submitted` to `partially_received` or `received`, or to
`cancelled` with a reason. Receipts post `purchase_receipt` movements; an
over-receipt is rejected and raises `over_receipt_attempt`. Purchase orders require
an approved supplier with current verified evidence and no failed evidence at or
after it (`commerce_supplier_verifications`).

### Gap

Supplier verification, purchase order creation and receiving have no Admin screen;
they are database commands. Landed cost, supplier invoices and three-way matching
are not modelled.

### Proposed correction

Admin screens for these commands are **DEFERRED**. Invoice matching is
**PLANNED** with the payment and finance workstreams.

### Implementation evidence

- `supabase/migrations/20261207070000_commerce_inventory_ledger.sql`
- `supabase/migrations/20261207072000_commerce_supplier_purchase_orders.sql`

### Acceptance tests

- `supabase/tests/commerce_inventory_ledger.sql`
- `supabase/tests/commerce_purchase_orders.sql`: evidence idempotency, unverified
  supplier refused, partial and final receipts, replay, over-receipt, cancellation
  rules, newer failed evidence blocks ordering, anonymous and customer denial.

### Licensing and security constraints

Odoo Community is LGPL-3; only public user documentation was read and no Odoo code
was used. Supplier evidence references stay in internal tables readable only by the
server role.

## 4. Shopify fulfillment orders and returns

### Source and evidence

- FulfillmentOrder object: https://shopify.dev/docs/api/admin-graphql/latest/objects/FulfillmentOrder
- Fulfillment service apps: https://shopify.dev/docs/apps/build/orders-fulfillment/fulfillment-service-apps
- Returns (merchant help): https://help.shopify.com/en/manual/fulfillment/managing-orders/returns

### Observed architecture or workflow

Shopify creates fulfillment orders automatically when an order is created; they
represent intended work at a location and move through an explicit lifecycle.
Fulfillments record the actual shipment with carrier and tracking. Returns are
requested, approved or declined by the merchant, received, and then optionally
restocked to a chosen location and refunded as separate steps.

### Transferable principle

Separate "work required" from "shipment happened", drive both through an explicit
state machine, and keep return approval, receipt, restock and refund as distinct
recorded decisions.

### Quincestone current implementation

Payment capture opens one `commerce_fulfillments` row per order.
`commerce_transition_fulfillment` enforces the state machine with an expected
status (stale reads fail with `40001`), records the approving operator, requires a
carrier and HTTPS tracking to ship, and on shipment posts one
`fulfillment_shipment` movement per variant and location, consuming the converted
holds. Customers request returns through `commerce_request_return`, which derives
the customer from the session and bounds quantities by what was ordered minus what
is already under a non-rejected return. Operators decide with
`commerce_transition_return` and receive with `commerce_receive_return`, which
posts `return_restock` movements to a chosen location. Customers can read their own
returns only through RLS and the column grants proposed in PR #162.

### Gap

Refunds are not issued here; `refunded` is set by the payment workstream through
`commerce_refund_recorded`. A return window and eligibility policy is not defined.
The return receiving screen is not built.

### Proposed correction

Return window policy is **DEFERRED** pending a commercial decision. The receiving
screen is **DEFERRED**. Refund execution stays in the payment workstream.

### Implementation evidence

- `supabase/migrations/20261207073000_commerce_fulfillment_returns.sql`
- `apps/admin/src/app/commerce/operations/page.tsx` and `actions.ts`
- `apps/account/src/app/(account)/orders/[id]/page.tsx` return request form

### Acceptance tests

- `supabase/tests/commerce_fulfillment_returns.sql`: skipped review refused, stale
  transitions refused, shipping consumes stock exactly once, other customers
  denied, over-quantity and cross-order lines refused, idempotent replay, customers
  see only their own returns and not internal notes, direct return DML denied,
  restock posts once, anonymous denial.
- `apps/admin/src/lib/operations-command.test.ts`
- `apps/account/src/lib/account/input.test.ts`

### Licensing and security constraints

Shopify documentation is proprietary and was read for public workflow concepts
only. Every command is `security definer` with an explicit authority check, and
every new table and function revokes default API grants before granting the
minimum.
