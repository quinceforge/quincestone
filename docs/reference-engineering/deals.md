# Reference engineering: Deals negotiation integrity

Scope: Quincestone Deals (QDE) counteroffers, acceptance, internal approvals, draft
confidentiality and participant isolation. Each section studies one public reference and
transfers principles only. No proprietary code, schema, wording or branding is copied, and
no infrastructure is added because a reference uses it.

Implementation: `supabase/migrations/20261207030000_qde_negotiation_integrity.sql`, which
supersedes the command bodies and read policies of
`20261206031000_qde_governed_mutations.sql` (PR #161) without editing it.

## DocuSign envelope status lifecycle

### Source and evidence

- Envelope status codes, eSignature REST API documentation:
  https://developers.docusign.com/docs/esign-rest-api/esign101/concepts/envelopes/status-codes
  (read 2026-12-06).

### Observed architecture or workflow

An envelope has an explicit status. `created` is a draft that has not been sent. `sent` and
`delivered` describe progress with recipients. `completed`, `declined` and `voided` end the
workflow; `voided` covers both a sender void and expiry, with the reason recorded. While the
sender has an envelope open for correction (`correct`), signing is stopped. Integrations are
told to react to status changes (Connect events) rather than infer state.

### Transferable principle

1. A draft is a distinct state that recipients do not act on.
2. Terminal states are final; reopening is a new artifact, not a status flip.
3. A party must not act on a document that is being changed underneath it.
4. Every status change is an observable event.

### Quincestone current implementation

Before this change, `deals.status` had draft and terminal values, but owners and creators
could update rows directly (fixed by PR #161), participants could read draft deals, nothing
prevented a terminal deal from being reopened by a trusted write, and offer transitions were
audited only when a command remembered to write an event.

### Gap

- Invited participants could read drafts.
- No database rule kept terminal deal or offer states final.
- A counterparty could act on a version that had already been replaced.
- Audit completeness depended on each command.

### Proposed correction

- `private.is_deal_participant` returns false while a deal is `draft`; `propose_deal` is the
  only command that moves `draft` to `proposed`.
- `private.qde_deal_guard` makes `completed`, `declined`, `withdrawn`, `expired` and
  `cancelled` final, forbids returning to `draft`, and requires an accepted offer for
  `ready_for_agreement` and later states.
- `accept_deal_offer` and `create_deal_counteroffer` take the version the caller saw and fail
  with SQLSTATE `40001` if it is no longer the open offer.
- `private.qde_offer_audit` and `private.qde_deal_audit` write a `deal_events` row for every
  offer and deal status change in the same transaction; `deal_events` is append-only.

### Implementation evidence

`20261207030000_qde_negotiation_integrity.sql` sections 2 to 5.

### Acceptance tests

- `supabase/tests/qde_confidential_drafts.sql`: participants, plain workspace members and
  outsiders read zero rows of a draft across all six tables.
- `supabase/tests/qde_governed_mutations.sql`: a cancelled deal cannot be reopened by a
  command or by a trusted write.
- `supabase/tests/qde_counteroffer_integrity.sql`: deal cannot return to draft or reach
  `agreed` without an accepted offer; audit rows cannot be updated or deleted.

### Licensing and security constraints

Public documentation only; no DocuSign code, API shapes or names are reused. Quincestone
does not integrate DocuSign. Status words in this repository keep their meaning from
`docs/00_COMPANY_ARCHITECTURE.md`.

## Ironclad workflow approvers

### Source and evidence

- Configure Approvers, Ironclad help center:
  https://support.ironcladapp.com/hc/en-us/articles/12266364514455-Configure-Approvers
  (read 2026-12-06).

### Observed architecture or workflow

Approvals are configured roles. Each approver is assigned explicitly (manually, by rotation,
by group default or by a named user). Approvals can be sequential or parallel. Approvals can
be configured to reset when the workflow reverts, when draft documents change, or when
selected properties (for example total contract value) change.

### Transferable principle

1. Approval is an assigned responsibility of a specific authorized person.
2. An approval applies to a specific state of the thing approved; when that state changes,
   the approval no longer applies.
3. Approval is internal authority, distinct from counterparty acceptance.

### Quincestone current implementation

`request_deal_decision` and `decide_deal_decision` (PR #161) required an assigned decision
maker but allowed the requester to assign themselves, allowed a counterparty participant to
hold internal authority, left decisions open on superseded offers, and left the deal in
`awaiting_approval` after the last decision resolved.

### Gap

- Self-approval was possible.
- Internal decisions and their reasons were visible to a participant decision maker.
- An approval of offer version N could remain in force after version N+1 replaced it.

### Proposed correction

- Decision makers must be another member of the owning team (deal creator or owner, or a
  workspace `owner`/`admin`), never the requester and never the author of the offer under
  decision; `decide_deal_decision` re-checks all three at decision time.
- A counteroffer cancels requested decisions attached to the superseded offer and records
  `decision_cancelled`.
- A declined decision on an offer blocks its acceptance; when the last requested decision
  resolves, an `awaiting_approval` deal returns to `negotiating`.

### Implementation evidence

`request_deal_decision`, `decide_deal_decision` and `create_deal_counteroffer` in
`20261207030000_qde_negotiation_integrity.sql`.

### Acceptance tests

`supabase/tests/qde_approval_integrity.sql`: self-assignment, counterparty assignment and
plain-member assignment are refused; the offer author cannot be assigned; an unassigned
admin cannot decide; a legacy self-assigned row cannot be decided; a counteroffer cancels the
pending decision; a declined decision blocks acceptance.

### Licensing and security constraints

Public help-center content only. No Ironclad terminology beyond generic words is reused and
no Ironclad integration is added. Approval reset is implemented only for offer supersession;
term- or property-level reset is not implemented.

## Alibaba.com Request for Quotation

### Source and evidence

- Alibaba RFQ: How Buyers Post Requests and Sellers Respond, Alibaba.com Seller Central blog:
  https://seller.alibaba.com/businessblogs/alibaba-rfq-how-buyers-post-requests-and-sellers-respond-px002drbj
  (read 2026-12-06).

### Observed architecture or workflow

A buyer publishes a defined requirement; suppliers decide whether to respond and submit
quotations with currency, validity period, inclusions and exclusions. The guide stresses
comparing offers on the same basis (quantity, currency, total cost), recording conditional
differences rather than treating offers as equivalent, and confirming final terms
separately: a shortlist or a quote is not a purchase decision.

### Transferable principle

1. Each quotation states its currency and validity; offers are compared on a common basis.
2. A supplier's quotation is between that supplier and the buyer.
3. Accepting a quotation is distinct from agreement, payment and fulfilment.

### Quincestone current implementation

Offers carried an optional currency and amount, the counteroffer command could change the
deal currency, offers had no enforced validity at acceptance, and terms had only `internal`
and `shared` visibility, so one participant's negotiated terms were visible to every other
participant of the deal.

### Gap

- Counteroffers could switch currency mid-negotiation and could omit an amount.
- Expired offers were not refused at acceptance.
- No participant-private term visibility.

### Proposed correction

- Counteroffers must use the deal currency (ISO 4217 format), carry an amount between 0 and
  999 999 999 999 999 minor units (inheriting the countered amount when omitted), and have a
  future expiry if one is given. Acceptance refuses expired offers and offers without an
  amount.
- `deal_terms.visibility` gains `private`, bound to a `participant_id` of the same deal;
  only the owning team and that participant can read it.
- Acceptance moves the deal to `ready_for_agreement`; it does not create an agreement,
  signature or payment.

### Implementation evidence

`create_deal_counteroffer`, `accept_deal_offer`, `terms_select` and the
`deal_terms_private_participant` constraint in
`20261207030000_qde_negotiation_integrity.sql`.

### Acceptance tests

- `supabase/tests/qde_counteroffer_integrity.sql`: currency switch, malformed currency,
  negative and out-of-range amounts and past expiry are refused.
- `supabase/tests/qde_approval_integrity.sql`: expired offer and expired deal cannot be
  accepted.
- `supabase/tests/qde_confidential_drafts.sql`: participant private terms do not cross
  between participants.

### Licensing and security constraints

Public blog content only. No Alibaba.com data, supplier, product or quotation is used or
imitated. A multi-supplier sealed RFQ (one requirement, separate negotiation threads per
supplier) is not implemented; today all active counterparties of a deal share one offer
thread. That is DEFERRED to its own design and threat model.
