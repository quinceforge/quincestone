# QS-ADS-001 — Intent-driven commercial discovery and advertising governance

**Decision:** Approved strategic architecture, NOT approval to serve ads, charge advertisers, access private conversations or change live ranking.
**Dependency:** QS-ONE-001 complete-work governance; verified Shop, Business, Edge, Admin and payment boundaries.
**Status:** Architecture only / monetization deferred.

## Strategic objective
Quincestone should connect declared customer needs to useful, eligible products and business services, with accountable commercial outcomes. Build trustworthy organic intent-driven discovery first. Only later evaluate clearly identified sponsored placements after real commerce and merchant operations are proven.

## Ownership
| Surface | Future responsibility | Release gate |
| --- | --- | --- |
| Shop | Organic product search, suitability, comparisons; later labeled sponsored products | Verified catalogue and checkout |
| Business | Customer acquisition signals, merchant campaign insights and outcome attribution | Verified business intake and consent |
| Edge / Core | Intent interpretation, recommendation eligibility, ranking policies and governed events | Tenant isolation, explainable policy, action authority |
| Deals | Eligible sourcing and commercial discovery; no implied financial service | Verified agreement lifecycle |
| Admin | Merchant/advertiser verification, creative review, fraud and placement policy | Operator-only authorization and audit |
| API | Versioned campaign, impression and conversion contracts when approved | Rate limits, scoped access and privacy review |
| Corporate | Public advertiser information only after product verification | Capability truth register |

## Trust and privacy contract
1. Organic relevance and product eligibility must be evaluated independently of paid sponsorship. Never sell compatibility, safety or stock truth.
2. Sponsored placements must be visibly and accessibly labeled, separate from organic results and never misrepresented as independent advice.
3. Do not provide private conversation content, personal profiles or customer identities to advertisers without a lawful basis and appropriate permission.
4. Measure only actual, acknowledged delivery and eligible events; distinguish candidate, selected, rendered, clicked and converted states. Prevent duplicate billing with idempotency.
5. Enforce advertiser verification, product publication approval, claims substantiation, regional advertising restrictions, fraud prevention and audit trails.
6. Respect consent, retention, deletion, access and jurisdictional requirements. No sensitive-category targeting without a separately approved legal assessment.
7. Keep recommendations useful when there are no advertisers. No sponsored results are necessary to fulfill an intent.
8. No billing, campaign launch, product publication, external communication or production migration is authorized by this decision.

## Domain model (proposed; no schema migration)
- `discovery_intents`: minimized, consent-aware query requirements, not raw private conversations by default.
- `eligible_offers`: published products, availability, jurisdiction, quality and suitability checks.
- `placement_candidates`: ranked organic or sponsored candidates with explanation and policy version.
- `campaigns`, `creative_reviews`, `budgets`: future advertiser operations, admin-governed.
- `delivery_receipts`, `click_events`, `conversion_attribution`: acknowledged events with anti-fraud and idempotency.
- `consent_records`, `retention_policies`, `audit_events`: accountable privacy and policy decisions.

These are logical concepts; reuse canonical tables/events and provider infrastructure before creating any new storage.

## Dependency-ordered programme
- **ADS-001:** record product opportunity, ownership, privacy and governance. No ad-serving.
- **ADS-002:** improve *organic* Shop search, product fit and quality explanations. Verify helpfulness and non-manipulative ranking.
- **ADS-003:** connect permitted Business acquisition source to actual enquiry and conversion outcomes.
- **ADS-004:** run a limited, clearly labeled sponsored product experiment with verified merchants and explicit user-facing disclosure; independent safety/legal approval.
- **ADS-005:** advertiser campaigns, budgets, reporting, billing through approved Stripe infrastructure, dispute and fraud controls.
- **ADS-006:** scale only after measured customer value, sustainable economics and policy maturity.

## Acceptance and cross-company boundaries
Neptlium and Pectran are separate organizations. This Quincestone specification does not authorize shared customer data, cross-company identity, joint advertiser profiles or financial-product advertising. Any related product work needs its own architecture, permissions and legal review.

Benchmark only public documentation and authorized visible behavior; do not copy proprietary design tokens, internal code, private systems or undisclosed ad mechanics. Promotional credits and deadlines must be verified at purchase time.

## Marketing truth
Until ADS-004 passes independent acceptance, do not claim Quincestone operates an advertising network or offers sponsored campaigns. The permitted description is **planned commercial discovery and intent intelligence**.

**Verdict:** APPROVED STRATEGIC DIRECTION / DOCUMENTED ARCHITECTURE / AD PRODUCT NOT IMPLEMENTED.
