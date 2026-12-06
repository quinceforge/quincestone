# Quincestone Deals / QDE

`apps/deals` is the Next.js Negotiated Commerce Operating System and product experience for deal discovery, creation, buyer intent, seller offers, qualification, terms, counteroffers, negotiation, agreement, transaction, fulfillment and deal outcome.

QDE owns the deal experience. It uses Quincestone Identity and governed Core boundaries, while agreement, transaction and payment states remain server-authoritative. Deals is separate from both fixed-price Shop and the Business OS.

Deals uses the shared `quincestone` Supabase backend. Deal-specific tables, RPCs, and permissions remain bounded, while people, organizations, agreements, payment reconciliation, provider executions, outcomes, and audit evidence use canonical cross-product identifiers rather than a competing QDE database.

Development: `pnpm --filter @quincestone/deals dev`. Quality gate: `pnpm --filter @quincestone/deals check`.

The canonical domain contract is `QuincestoneDeal.app`; attachment was not reported by the inspected Vercel project. See [canonical architecture](../../docs/00_COMPANY_ARCHITECTURE.md) and [One Quincestone Backend](../../docs/03_ONE_QUINCESTONE_BACKEND.md).


## Database authority contract

The negotiated-commerce surface is a peer of Shop, not a Business OS module.
The additive QDE authority migration replaces recursive participant read policies
with caller-bound checks. Anonymous users receive no graph access; authenticated
users read only owner/creator or explicitly connected participant rows, with
internal terms/events restricted and assigned decisions visible to their decision
maker. Direct browser DML on the six deal graph tables is denied. The four existing
transactional RPCs retain their signatures and explicitly authorize the caller,
serialize negotiation against the deal row, and write audit events. An assigned
decision records approval or decline, not an agreed deal or binding contract.
Public invitation/participant provisioning, cross-domain sign-in, agreement and
closure flows remain separate work. No production migration or domain verification
is implied. Before an authorized release, verify the canonical quincestone project,
migration ledger, PostgREST grants, and concurrent transaction behavior; run
`supabase/tests/qde_governed_mutations.sql` on a disposable database only.
