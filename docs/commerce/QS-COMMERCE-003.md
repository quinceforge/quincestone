# QS-COMMERCE-003

Draft #238 remains on hold. Recovery #219 is immutable. The changes after #236 are the review scope for commerce. Database replay, activation and publication require separate approval.

## Supplier and checkout

The Admin sourcing page and Shop consume the same private selection in packages/config/src/cj-selection.json. Each product ID comes from its indexed CJ listing URL. Each fixed USD amount is a proposed retail price in cents. No exact variant, current inventory, permission to use images or delivery country was inferred from an index entry.

The protected Dev sourcing tool checks exact variants, CN inventory and a fresh single-unit freight quote. A private draft still requires separate evidence, QA and publication controls. Checkout requires a unique exact variant match, approved listing and rights, fixed price, verified destination and postal code for CJ SKUs. Current selection records intentionally fail this check. No purchase endpoint is enabled.

## Post-payment workflow

The existing signed Stripe webhook and reconciliation RPC remain payment authority. A Secure, HttpOnly, host-only cookie binds a guest checkout browser to the order, checkout attempt, payment and Stripe session. The status page discards the redirect query and never accepts it as proof. Only a matching guest receipt with one verified, amount-matched Stripe payment can read shipment and return status. Access lasts 60 days from order creation. Clearing cookies or using a different browser requires support. No email matching or automatic customer linking occurs.

Admin → Commerce → Shipments and returns requires administrator authority. It reads the canonical payment, refund, address, order lines and selected supplier records. Record review and approval before entering verified carrier evidence. These actions do not purchase, pay or contact a carrier. The server checks the current version, audits intent, conditionally writes one workflow record and audits completion. Audit and write calls are separate. After an interruption, inspect the canonical row and audit history before retrying. Payment checks and shipment updates are not a single database transaction. Shipment state stays on the fulfillment record.

The receipt refreshes while open and announces changes in the page. No background message delivery is configured. After recorded delivery, a guest may submit one full-order request. The deterministic case ID prevents a repeated insert from overwriting an existing review. Individual items and linked accounts use support. Approval and receipt can lead to refund review. Only payment evidence can establish settlement. The guest flow ignores customer-owned claims. The existing authenticated return policy still requires database review before wider use.

## Reporting and outstanding verification

Current supplier quotes provide estimated product margins. The cost worksheet uses verified cash less successful refunds and requires explicit actual expenses, including zero amounts. Calculations stay in the browser and do not create accounting records. No automated expense ledger or fee import is claimed.

Before release, verify exact supplier evidence and destination terms, database permissions and concurrency, Stripe test-mode reconciliation, shipment and return evidence, outbound notification consent and transport, accounting inputs, independent Artemis evidence and human acceptance. Local fixture runs cannot establish these conditions.
