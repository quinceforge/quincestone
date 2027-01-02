# QS-APP-008 — Commercial review and payment admission

Status: source candidate, not a production release. Depends on the hardened QDE candidate from PR #243.

## Implemented

- Personal, Business and Shared deal rooms use the same scoped QDE authority.
- An owning actor can prepare one immutable review snapshot per exact accepted offer, including its shared offer-specific and deal-level terms, excluding internal/private terms.
- One current authorized actor on each side can acknowledge the SHA-256 fingerprint. Acknowledgement is review evidence, not legal execution.
- After both acknowledgements, owners can plan installments (invoice drafts) and delivery milestones. All writes serialize on the deal; draft totals cannot exceed the accepted value. Drafts remain private to the owning team and do not become receivables.
- Each side can record cancellation/dispute requests without changing deal status, refunding, notifying or settling anything.
- Creation, exact retry and conflicting-request detection use transactional RPCs, not direct authenticated table mutation.

Enable the separate server-side App flag `QUINCESTONE_QDE_COMMERCIAL_REVIEW_ENABLED=true` only after exact migration replay, independent access review, Dev migration authorization and role-based browser proof. This UI flag is not a database authorization boundary. The RPC itself uses authenticated identity and QDE authority; never expose service credentials to the App.

## Remaining release gates for the commercial lifecycle

1. Legal execution: define parties and signing authority, document versioning, consent evidence and signature verification; enforce decision and participant eligibility. No acknowledgement is promoted to a legally executed agreement by this change.
2. Invoice issuance: bind a payable invoice to executed evidence and approval, jurisdiction and tax rules, immutable invoice number, amount/currency, payer and outstanding balance. Preserve the draft record, use a separate guarded issuance event.
3. Payment transport: use server-side Stripe Checkout, stable idempotency reference per invoice/payment attempt, and verified customer authority. No customer-supplied price, no checkout for draft invoices. Separate negotiated invoice identity from fixed-price Shop order identity.
4. Reconciliation: extend the existing `commerce_stripe_events` provider event identity ledger with explicit target routing before payment is enabled. Verify raw webhook signatures, deduplicate event IDs, bind the stored provider intent/session to the exact issued invoice and amount/currency, reconcile out-of-order events, and handle mismatch/review cases. Do not infer payment from redirects. No payment truth is created in this PR.
5. Delivery: add guarded work-start/review/completion, settlement receipts, dispute resolution and refund workflows. Provider-confirmed payment/refund events are required before updating collected revenue.
6. Release: exact head CI, concurrency/tenant isolation, test-mode end-to-end acceptance, independent Artemis acceptance, and explicit owner approval precede any merge, migration, configuration or deployment.

This change is an additive review/planning layer. It is not a live billing or signature system and does not touch Shop payment reconciliation.
