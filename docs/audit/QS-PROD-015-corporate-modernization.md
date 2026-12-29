# QS-PROD-015 — Corporate modernization candidate

Baseline: 415cc445e564890fbc3ff07f641edd2ac7d6ab5a. Owner authorized implementation, not merge, hosted deployment, migration or provider changes. Corporate owner: apps/web. Other surfaces and provider authority remain unchanged.

## Implemented scope
- Rebuilt gateway, restored four-group information architecture, contextual search and footer. Corporate no longer promotes registration or displays an account icon; existing clients have an explicit App sign-in link.
- All 22 platform/pillar and generic capability/industry/company pages gain distinct examples, expected deliverables and related destinations. Business, Edge, Commerce, Deals, About, assessment, discovery, contact, application and transactional copy improved. Existing demos and policy content are retained where changing them would imply unverified capabilities or terms.
- Added Opportunities with contact-only enquiry flow; plural Deals alias. No new product, supplier, client or availability claims.
- Existing four repository image blobs copied byte-for-byte into served public assets and mapped to Edge, Deals, Opportunities and Assessment. Git blob identity verified; original owner PNG comparison still required for full visual provenance. No Commerce image introduced.
- Both sitemaps match the public canonical directory; exclude transactional, alias and demonstration routes. Not-found routes noindex; hosting must still independently verify genuine HTTP not-found handling.
- Payment provider remains authoritative. Onboarding now requires explicit paid state and avoids presenting an unwired form. Public submission and payment server boundaries unchanged.
- Verification inventory expanded to all 41 content routes plus not-found: 393 independent browser check records across eight widths and native zoom, including actual asset loading and metadata. Existing security gates retained, with strict manifest verification and negative self-tests.

## Evidence and holds
Local source checks and Git blob hashes; exact-head CI must execute on repository runners. Local frozen offline dependency install blocked by missing @supabase/ssr tarball. No claim of full local build, design benchmark acceptance, production submission, payment, or deployed runtime. No actual client, supplier or catalogue record fabricated. Legal text is retained, not certified as legally adequate. No deployment or production changes authorized.

Before approval: exact-head CI, independent Artemis/human acceptance, visual review of all routes and protected fixture conversion verification, plus owner review of image provenance. Performance metrics, crawler HTTP status and actual runtime provider behavior remain to be qualified. Rollback: reject/revert focused Corporate candidate; do not change main or provider settings. Merge and production release require separate explicit authorization.
