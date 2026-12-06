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

### Negotiation integrity (20261207030000)

`20261207030000_qde_negotiation_integrity.sql` supersedes the command bodies and read
policies above without editing the earlier migration:

- Owning team: deal creator, deal owner, and `owner`/`admin` members of `deals.workspace_id`.
  Plain workspace members hold no Deals authority. Invited participants are the
  counterparty; `observer` participants read only.
- Drafts and internal notes (internal terms, events, decisions and participant records) are
  visible only to the owning team. Participants see nothing until `propose_deal`, then
  shared rows and their own `private` terms. Removal (`remove_deal_participant`) ends access
  on the next statement.
- `create_deal_counteroffer(deal, countered offer, countered version, ...)` must name the
  current open offer and the version the caller saw; it supersedes that offer atomically,
  keeps the deal currency, and validates amount and expiry.
- `accept_deal_offer(offer, expected version)` accepts only the exact open version, only
  from the side opposite the offer author, only in `proposed` or `negotiating`, and moves
  the deal to `ready_for_agreement`. No agreement, signature or payment is implied.
- Internal decisions are assigned to another owning-team member; nobody approves their own
  request or their own offer.
- Triggers keep offer versions monotonic and immutable, allow one open and one accepted offer
  per deal, keep terminal states final, and write a `deal_events` row for every offer and
  deal status change in the same transaction. Events are append-only.

SQL tests: `supabase/tests/qde_*.sql`; races: `supabase/tests/concurrency/qde_*`. Run them
with `scripts/db/replay-migrations.sh` against a disposable local database only. Known gaps:
`deals` columns such as `next_action` are readable by participants once proposed, there is
no participant invitation UI, and expiry is enforced at command time rather than by a
scheduled transition.
