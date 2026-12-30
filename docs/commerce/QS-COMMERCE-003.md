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

## Follow-up to Artemis run 52811026811

The prior review was advisory. Its report identified weak evidence checks, audit failure handling, coverage gaps and unverified media. Dispatch now checks returned identifiers, relation shapes and order ownership, separates intent, write and completion failures and prevents automatic retries. A failure to record completion needs administrator reconciliation. No transaction across those calls is claimed. Margin reporting checks settlement and costs before calculation. The pricing form receives one price and the selected variant. The private listing table stays out of the client module.

The repository now tests initial sourcing form controls, malformed supplier replies, tracking, settlement currency, stale updates, failed audits, Stripe session mismatches, synthetic notifications, costs and refunds. The claims of embedded credentials and interpolated SQL were not substantiated. References to test fixtures and typed Supabase filters are not evidence of either. Media and destination holds remain mandatory. No product approval was inferred from the review.

## Test-mode integrations

Ordinary Shop and Admin tests use local transports and synthetic data. The two provider entry points are excluded from default Vitest discovery. They reject deployed contexts and require explicit local configuration. They do not connect to production databases or run migrations. Never commit credentials or put them in reports.

- Shop's test:providers uses the Shop Stripe adapter to create, read and expire an unpaid synthetic Checkout Session. It requires QS_TEST_MODE set to synthetic-only, a unique QS_TEST_RUN_ID of 8–64 letters, digits, underscores or hyphens, and an isolated QS_TEST_STRIPE_KEY beginning with sk_test_.
- Admin's test:providers additionally requires QS_TEST_CJ_KEY, QS_TEST_CJ_ACCESS_TOKEN, QS_TEST_CJ_VID, QS_TEST_CJ_METHOD and QS_TEST_RESEND_KEY. Use only isolated test credentials. Verify the variant belongs to the private selection and the quoted CN to US method is available. The runner requires a fresh stock and freight check, uses a synthetic US address and submits one unit with isSandbox=1 and payType=3. The CJ detail must confirm sandbox mode and identity before simulatePay, updateStatus and updateTrackNumber. It never calls balance payment. See [CJ order API](https://developers.cjdropshipping.com/en/api/api2/api/shopping.html).
- A separate synthetic Stripe test PaymentIntent uses pm_card_visa. The refund is scoped to that payment. Only verified balance transactions supply fees. The cost calculation uses CJ goods, postage and additional charges, with zero synthetic return handling and overhead. Order updates go exclusively to delivered@resend.dev. Provider acceptance is not inbox delivery. The runner does not mark real orders paid, shipped or refunded.
- If a provider reports pending data or a timeout, inspect the test records before another run. Distinct run IDs are distinct synthetic transactions. Never retry an uncertain write under a fresh identity.

The two test flows do not prove the combined deployed Checkout webhook, database transactions, live fulfillment or notification consent. Those require separate evidence.

### Read-only catalogue verification

Run `pnpm --filter @quincestone/admin test:cj-audit` locally with QS_TEST_MODE=synthetic-only, a securely injected QS_TEST_CJ_KEY and QS_TEST_COUNTRY set to one uppercase destination code. For US quotes set QS_TEST_ZIP to a synthetic ZIP such as 02108. Repeat for each test ZIP and omit the variable outside the US. Keep output private. The runner lists candidates for unresolved products and fails when any product lacks a matching quote. It never picks a variant automatically. Once a reviewer records the exact variant in the private selection, the runner checks identity, CN stock and one-unit freight at the fixed price using the sandbox fee and margin assumptions. A quote does not establish postal coverage or image rights. Separate evidence and approval remain required. This command has no Stripe, notification or supplier order step.

The private selection records two candidate SKUs without variant IDs from the indexed CJ listing URLs, LD221 for the lap desk and white for the charging stand. For these entries the read-only audit requires exactly one matching SKU under the product ID, agreement with any recorded variant ID, and matching variant detail before quoting. A quote leaves the selection unchanged. Neither a listing's free-shipping label nor a supplier SKU establishes postal coverage or image rights.

The six-lid listing uses the archived CJ catalogue entry for one set (CJCF1723695-1Set, VID 1642738075476840448). The adjacent two-set entry is a different offer. This historical ID is for private matching only. The latest public lookup returned code 530, so current availability remains unconfirmed. The audit must match both SKU and VID. The archived fractional-cent supplier amount is not an exact settlement amount. No stock, image authorization or destination approval was carried forward.

### Private catalogue candidates

Twelve products now have one provisional option per listing, matched by product ID, variant ID, SKU and option across two public CJ snapshots. Review the exact colors and pack sizes in the private selection before approval. The desk and charging stand still have SKU evidence only. The lids remain historical. The public catalogue cannot confirm current warehouse stock, asset licensing or address eligibility.

The black luggage listing showed USD 85.100 against the former USD 59 proposal. Hold it for a fresh supplier quote. The cable case showed USD 11.941, which needs an exact settlement amount. The parser accepts a third decimal digit only when it is zero. The audit rejects fractional cents and never changes fixed prices.

### Private pricing and alternative sourcing

The proposed luggage price is USD 129. At USD 85.10 cost, the existing 2.9% fee, USD 0.30 fixed expense, one-cent cushion and 10% target leave USD 26.94 for freight and listed extras. Actual eligibility requires a fresh quote. No published price changes.

Admin lists four separate CJ options under the original products. The cable case and clock dock are different variants from different listings. The desk lamp and snack box are category alternatives only. The read-only audit reports each separately by alternativeTo. Its pass condition depends only on the original 15. An alternate quote cannot clear an original failure. Shop has no alternate mappings. No media, stock or delivery approvals transfer between offers.
