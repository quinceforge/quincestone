# QS-EXPERIENCE-040 — Corporate experience qualification

**Scope:** Corporate only, based on the existing QS-PROD-015.8 candidate (PR #230, cc16ff87ad03373c82523584d47be8fdc8e4bc39), which incorporated canonical main cd13a8e74ee0955835eb79c5200cb0f8ef0acd73. This candidate is not a release, and must not trigger hosting deployment. PR #234 brand integration remains separate.

## Experience criteria

- Apple: purposeful imagery, hierarchy, generous but useful space, direct language.
- Stripe: outcome-led conversion and clear next steps, no dark patterns or unverified payment promises.
- Vercel: technical clarity, predictable interactions, mobile and keyboard access.
- Shopify: explicit buying/business pathways and separate product ownership.
- Microsoft: concrete industry pathways with accurate boundaries.

Original QVS tokens and image blobs retained; the two concept images are inherited from #230 and remain reviewable. No copying benchmark pages, assets or wording. Corporate checkout remains disabled; no change to backend, payment, booking, Shop, Deals, identity or database authorities.

## Route register (41 distinct Corporate views)

The audited 40 plus Opportunities. Shop is external; /deals and /demo are redirects rather than extra pages.

| Route | User journey / role | Candidate change |
| --- | --- | --- |
| / | Find appropriate product / assessment | Outcome headline, direct assessment, discovery, commercial choices |
| /platform | Understand operating model | Intent-led discovery action, differentiated lifecycle |
| /discover | Understand demand | Inherited editorial context, shared experience rhythm |
| /build | Specify digital infrastructure | Inherited scoped project context, shared experience rhythm |
| /operate | Own work and authority | Inherited policy context, shared experience rhythm |
| /scale | Improve measured outcomes | Inherited improvement model, shared experience rhythm |
| /business | Explore business services | Inherited business offers and boundaries, shared experience rhythm |
| /edge | Understand governed intelligence | Inherited accessible tab and fictional demo, preserved artwork |
| /industries | Choose relevant sector | Contextual assessment and sector action |
| /industries/roofing | Service intake scenario | Fictional demo and assessment action |
| /industries/solar | Specialist qualification | Assessment and qualification action |
| /industries/dental | Administrative intake only | Reviewed implementation and privacy action |
| /industries/professional-services | Non-confidential brief | Reviewed implementation and process action |
| /process | Plan implementation | Apply and assessment actions |
| /commerce | Understand commerce | Inherited Shop/Deals destinations, common rhythm |
| /deal | Negotiated commerce | Inherited sourcing journey, preserved artwork |
| /opportunities | Explore commercial opportunity | Inherited sourcing journey, preserved artwork |
| /about | Institutional identity | Inherited institutional story, common rhythm |
| /research | Published evidence boundary | Company approach and contact actions; no fabricated publications |
| /security | Trust and security principles | Inherited institutional legal content; no invented certifications |
| /careers | Careers information | Honest availability and company/contact actions |
| /contact | Submit enquiry | Inherited challenge-protected intake |
| /intelligence | Understand interpretation | Fictional demonstration, Edge action |
| /knowledge | Approved knowledge | Policy and Edge action |
| /policies | Understand authority | Review and demonstration action |
| /workflows | Owned work | Routing and implementation action |
| /escalations | Human judgement | Trace inspection and security action |
| /integrations | Authorized connection | Reviewed implementation and process action |
| /workflow-routing | Routing criteria | Demonstration and qualification action |
| /qualification | Minimal information | Demo and assessment action |
| /operations | Inspect work | Demo operations and workflow action |
| /privacy | Privacy information | Inherited legal information |
| /terms | Terms information | Inherited legal information |
| /cookies | Browser storage information | Inherited legal information |
| /assessment | Human-reviewed intake | Received reference, no browser-generated verdict, next step |
| /product-discovery | Make three local decisions | All three answers inform recommendation and destination |
| /apply | Request project review | Inherited protected intake, linked from pricing |
| /demo/experience | Fictional request | Inherited bounded sandbox |
| /demo/operations | Inspect fictional traces | Correct selection after search, empty result feedback |
| /pricing | Reviewed engagement | Scope, acceptance, commercial terms and enquiry; no checkout |
| /onboarding | Verify payment state | Accurate pending status, explicit recheck, no promise to restart checkout |

## Evidence and limitations

New regression suite enumerates all 41 unique views and confirms heading/route resolution, 18 route-specific action pairs, discovery reset and answer-dependent guidance, and fail-closed pricing. Earlier #230 includes separate full-browser certification and asset hash tests. Exact-head lint, typecheck, tests, build, real browser geometry and interaction verification, accessibility, CI security and proof, and independent human acceptance remain mandatory.

Local dependency install blocked by active pnpm supply-chain trust policy for eslint-import-resolver-typescript@3.10.1, semver@6.3.1, undici-types@6.21.0 and vite@5.4.21. No policy relaxation or lockfile changes. Hosted intake, payment ownership, operational routing, security claims and commercial status must not be upgraded without independent evidence. Production must remain unchanged. The legal content requires owner/legal review; research/careers require real approved material before claiming publication/vacancies.

No merge, migration, deployment, payment activation or real submission authorized.

## QS-EXPERIENCE-040.1 — exact-head qualification and canonical brand reconciliation

- Original PR #235 head `200a69d82df78c69bc3fc7aec52ca3830ea677df`: security and controlled-width successful; quality failed on a stale source-string assertion for the new resolved action variables; proof correctly failed downstream.
- Corrected head `6ab421a11a7deb7913ffa6cd171dce1a79336d58`: Quality 52708204122 (176 Web tests; 49/49 monorepo tasks), Security 52708204038 (CodeQL and Semgrep), Controlled-width 52708203985 (393 passing checks, zero failures; 336 route/viewport checks covering 41 Corporate views plus not-found at 320, 375, 390, 768, 1024, 1280, 1440, 1920 px), Proof 52708204030 (success). This evidence applies to that head only; neither a production deployment nor manual visual or owner acceptance is implied.
- Canonical main advanced to `aafc49850d8a7910c74931bc05bb64a26e6cd23f` when the owner-approved QS-BRAND-001 PR #234 merged. Reconcile this main into the candidate, not the reverse. Seven Vercel config conflicts resolved by retaining both exact branch deployment-disabled entries. The cinematic asset hashes remain unchanged. Canonical brand asset contracts pass 3/3 locally after reconciliation.
- The reconciled candidate requires a fresh exact-head quality, security, browser and proof run before independent owner acceptance. No merge to main, hosted deployment, migration, payment activation or live submission authorized. Real persistence and payment authority remain independently gated; screenshot aesthetics and marketing/legal accuracy remain owner review subjects. PR #230 is inherited history, not a separate merge instruction.

## QS-EXPERIENCE-040.2 — evidence inspection and Corporate candidate consolidation

- Exact PR #235 head `19044ea70f53ac519c5e7663b11abff58773741a` passed Quality (52741440504, 176 Web tests and 49 monorepo tasks), Security (52741440655), Controlled-width (52741440548, 393 checks), and Proof (52741440492). Independently retrieved browser artifact 18236183262: ZIP SHA-256 `5acc9fbbbf667a6939121d4d03ee3700ff4f6e72e8506b7cda1242e19c4f9dd5`; verified all 480 manifest entries against their sizes and hashes. Desktop/mobile hero and whole-page contact-sheet review covered all routes plus not-found; this is not a full-resolution human design certification. Visual refinements remain, including repetitive informational layouts and some low first-fold actions.
- PR #230 advanced to `b0cfc159eec91f6c5b7b99eea4f4079dd1e102f2`, diverging from #235 at `cc16ff87ad03373c82523584d47be8fdc8e4bc39`. Both branches already contain approved brand main `aafc49850d8a7910c74931bc05bb64a26e6cd23f`. The unique assessment hardening from #230 is incorporated here: canonical answer-only payload, no browser score/report, blank optional website, verification challenge and retry semantics, receipt-only human-review wording. Preserve #235 pricing/contact links and assert them in the assessment regression.
- This consolidation is not qualified by the preceding SHA's green CI. Fresh exact-head CI and independent acceptance are mandatory. Recommend reviewing one Corporate candidate, #235, with #230 retained pending owner disposition; no merging or closing either PR. Hosted intake, operational review/response, payment and legal/marketing acceptance remain gated. No deployment, live submission, migration or payment activation.

## QS-EXPERIENCE-040.3 — visual hierarchy and conversion qualification

- Exact preceding head `59366c62086e02ba791505aa617b55168ede2ee3`: verified 4/4 CI suites, Quality 52754725652 (177 Web tests, 49 monorepo tasks and synthetic intake database qualification), Security 52754725563, Controlled-width 52754725641 (393 checks), Proof 52754725637. That evidence is not transferred to this revision.
- Refine the homepage and Business headline width, product and lifecycle hero rhythm, discovery, legal reading, pricing and sandbox entry density. Distinguish capability cards, industry surfaces and company editorial rows. Add navigable lifecycle and industry directories. Surface clear next actions in the lifecycle hero and 22 practical-context briefs; keep demo data fictional and maintain all approved assets and QVS tokens.
- Contact and implementation now expose the form earlier, retain safety guidance, isolate form instance on route change, validate HTTP/HTTPS URLs without credentials, and distinguish application from enquiry. Require verification before the callback can submit; a failure retains inputs and a confirmed receipt retains only the reference. No backend or payment authority changes.
- Extend browser certification by eight mandatory, isolated conversion navigation checks (401 total), including first-fold bounds at 375/1440 and actual traversal from platform, industry, pricing and discovery into assessment/application. Extend the exact-source evidence inventory and missing-evidence tests, not relax them. Add isolated Web regressions for the directory links, editorial destinations and form receipt/error/retry state. Local evidence-gate self-test and script syntax passed. Local pnpm check still rejects the same four supply-chain entries; no bypass. Fresh full CI and human visual review are required after this revision.
- Legal accuracy, approved research and careers material, real service persistence/operational response, payment and onboarding authority remain separate gates. No merge, migration, live submission or deployment authorized.

## QS-EXPERIENCE-040.4 — narrow-screen demo and evidence review

- Exact corrected predecessor `9ffdc954df31781f4d8993eb15188c877b99c55a`: Quality 52755979140 (202 Web tests, 49 monorepo tasks, isolated PostgreSQL intake tests), Security 52755979117, Controlled-width 52755979331 (401 checks, zero failures at eight widths), Proof 52755979204. All four succeeded on that SHA, not this revision.
- Independently retrieved preceding render artifact 18243326001 (SHA-256 `58904519604704440647bda36bc0553f200579534b0e64497f49b87b89cf49fc`) and corrected render artifact 18243308011 (SHA-256 `f6d7e68706c79e99bba50796308cdb09455b64cc0ff4044960e778b14977759b`). Verified all 488 manifest entries in each archive. Reviewed desktop and mobile hero/full-page contact sheets for the 41 route inventory above plus 404. At 375 and 1440 px, 80/84 corresponding corrected screenshots were pixel-identical; the four changed Contact/Application screenshots were separately inspected. This is evidence inspection, not a full-resolution human visual sign-off.
- Observations: lifecycle and capability narratives now offer contextual destinations; industrial detail pages lead to assessments; pricing leads to an implementation request rather than unsupported checkout. Corporate identity remains coherent. Repeated informational layouts, spare editorial sections and delayed discovery controls still limit distinctive benchmark-level polish. Research and careers honestly expose availability boundaries rather than fabricated content. Legal pages require owner/legal validation, while commerce destinations need their separate commercial release proof.
- The 320px predecessor placed the demo textarea at y=876–1026 in an 812px viewport. Compact the heading, introduction, warning and input card; remove duplicate labels, retain visible fictional-data and confidentiality warning with accessible association. Check full textarea and Run button bounds at 320, 375, 390 and 1440 px. Preserve the fixed demo tenant and no-action boundary; add isolated response/trace/clear and invalid-response regression tests.
- Conversion qualification on predecessor: browser traversal Platform → lifecycle; industry → assessment; pricing → application; discovery → assessment. Contact and assessment receipt/error/retry and synthetic persistence tested without real submissions. Demo-to-operations requires the new isolated trace test and exact-head CI; hosted intake/notification/response, runtime and onboarding/payment are not production-qualified. Independent human acceptance remains outstanding.
- Script syntax, evidence-gate self-test and diff hygiene passed locally. Local pnpm check blocked by the same four dependency trust downgrades noted above; no trust bypass or lockfile mutation. Fresh exact-head four-workflow evidence and 320px rendered confirmation required. No merge, migration, deployment or real submissions authorized.

## QS-EXPERIENCE-040.5 — editorial refinement and bounded commercial continuity

Scope: all 41 Corporate routes on the consolidated PR #235; no change to canonical main, approved QVS tokens, official wordmark/imagery, backend migrations, live services, payment authorization or product publication. Preserve the exact QS-PROD-015.11 payment-session isolation and separately gated Insight/payment lifecycle. No deployment, production writes, merge or live submissions.

Predecessor `db12561a7b2c71b73d8473a281c58093188a198f`: independently inspected all four successful runs (Quality 52757330140, Security 52757330171, Controlled Width 52757330174, Proof 52757330095). 216 Web tests, 49 monorepo tasks, 401 browser checks, zero failures. 320px demo input y=459–571; Run y=583–627; viewport 812. Vercel reported zero deployments. The preceding visual contact sheets showed generic first-fold white space, repeated context sections and delayed first discovery action. This is not owner visual acceptance.

| Route family | Refined experience / qualification |
| --- | --- |
| / | More explicit customer outcome and four product paths, preserved approved image. |
| /platform, /discover, /build, /operate, /scale, /process | Bounded section rhythm; retain lifecycle navigation and scoped review; keyboard progression on the four lifecycle consoles. |
| /edge, /business, /commerce, /deal, /opportunities, /about | Preserve imagery; readable product editorial and active keyboard tab state. Explicit sourcing, partnership and proposal handoffs; Shop destination not represented as a verified purchase. |
| /intelligence, /knowledge, /policies, /workflows, /escalations, /integrations, /qualification, /operations, /workflow-routing | Move unique illustrative context beside the hero; remove duplicated narrative; clearer outputs and next-action hierarchy. |
| /industries, /industries/roofing, /industries/solar, /industries/dental, /industries/professional-services | Sector-specific illustration distinguished from live client claims; context panel and governed handoff. |
| /research, /careers | Company editorial treatment; no invented publication, vacancy or recruitment claims. |
| /security, /privacy, /terms, /cookies | Preserve legal substance; improve reading rhythm and anchor offset. Owner/legal validation remains required. |
| /assessment, /demo/experience, /demo/operations, /product-discovery | Compact decision entry, preserve demo privacy notice and fixed tenant, improve metric geometry, explicit accessible discovery progress, retain local-only recommendation. |
| /contact, /apply, /pricing, /onboarding | Allowlisted enquiry context and guidance; no query-derived personal payload, receipt or entitlement. Existing protected implementation/intake and payment status boundaries retained. |

Commercial qualification: isolated browser traversals for lifecycle, sector, assessment, application, pricing, Shop canonical destination, sourcing, partnership, proposal, demo operations fallback, and missing-session onboarding fallback at all eight widths. The first discovery choice must be completely in the first viewport at 320/375/390/1440px; preserve previous 320 demo gate. Extend proof to require each explicit conversion result, measured geometry and no live submission; add negative fixtures for missing/false journey evidence, offscreen discovery and live submission. Isolated Web regressions cover 14 capability/industry contexts, three commercial topics, rejected arbitrary topic values, and keyboard progression on seven consoles.

Hosted acceptance remains BLOCKED: no authorized production/read-only protected rehearsal for live intake persistence, operator routing/response, provider payment ownership, checkout, actual supplier/Shop order fulfilment or report entitlement. These are distinct from browser navigation, synthetic intake and mocked payment verification. Do not declare benchmark parity or production readiness without exact-head evidence, independent visual review and owner acceptance. Local dependency policy must remain enabled.

First QS-EXPERIENCE-040.5 exact head `6572c91508f66e9af7b78be386848d024037e820`: Security succeeded; Quality failed on the new helper's DOM-type lint rule and Proof failed downstream. Rendered browser completed 393 passing checks and 8 conversion failures, all at the asynchronous Demo Operations empty-state check. The first revision's build and route evidence do not qualify the correction. Reuse the existing centralized tab handler (respect consumed events, scope to the active tablist, skip disabled tabs) rather than adding a duplicate per-page helper. Explicitly wait for the destination route's visible heading, without weakening any assertion. New exact-head CI required. Local pnpm check remains blocked by the four existing trust downgrades; no bypass.

## QS-EXPERIENCE-040.6 — protected runtime admission (2026-12-30)

**HOLD.** This is read-only provider reconciliation and draft-source remediation, not hosted acceptance or release authorization.

Predecessor PR #235 head `fdadd021634fa90a4e7176cb80640da677f7d316` against main `aafc49850d8a7910c74931bc05bb64a26e6cd23f`: Security 52759811207, Quality 52759811227, Controlled Width 52759811194 and Proof 52759811182 all succeeded. 246 Web tests, 401 browser checks, all 41 routes, 488 manifest entries. Independently retrieved proof artifact 18245102706, SHA-256 `b3470ba29e322fad51c957c4c596c5d6b859dcde71cf5316515c6463ee787412`, source/base matched; integration `9758ff3cf31f5af42e34ccd6c88d384a053c818b`, VERIFIED, acceptance=false. These checks do not transfer to a successor commit. No independent owner visual acceptance yet.

| Gate | Read-only observation | Admission |
| --- | --- | --- |
| Corporate hosting | Canonical webquincestone project has verified www domain and no Git link; zero deployments for predecessor head; SSO protection excludes custom domains. | No protected exact-source runtime available. |
| Intake configuration | Vercel project metadata contains public site/email/Supabase variables, but not the intake site key or required server enable/origin/Supabase/service-role/challenge/quota keys. | Blocked; no secret values accessed. |
| Supabase production | Three intake tables have RLS, but direct anon INSERT grants remain; v2 intake and quota RPCs absent, assessment structured fields absent; authenticated/service-role SELECT grants missing on inspected intake tables. | Blocked; no row data read or DDL. |
| Supabase Dev | RLS and no direct anon INSERT on the three tables, legacy publicly executable submit_public_form remains; structured assessment fields present, v2 intake/quota RPCs absent. | Blocked; Dev is not proven equivalent to intended schema. |
| Migration history | Production 62 and Dev 31 recorded version IDs, zero exact shared IDs; repository has 62 migrations. | Reconcile lineage/schema against an isolated restored target; do not replay blindly. |
| Payment | No Corporate Stripe server key in Vercel metadata. Stripe inventory shows a live Quincestone account and a sandbox named New business sandbox, not independently bound to this rehearsal. | No payment/provider requests; owner must designate isolated sandbox. |
| Root function wiring | Missing /api/payment-status adapter; two legacy commerce root adapters referenced absent Corporate implementations. | Draft adds gated status-only adapter and explicitly returns 503 for legacy checkout/webhook; no acknowledgement, forwarding or payment side effect. |

The status endpoint defaults off; enable only with explicitly selected mode (test/live), corresponding server-side Stripe secret or restricted key, and mode-matching session ID. Provider responses must match session ID/mode and return only validated minimal state; never infer a paid state from no-payment-required, expired, malformed or mismatched data. This is not ownership, entitlement, fulfilment, or checkout authorization. Existing checkout stays disabled. Before any future deployment, reconcile actual legacy webhook destinations and dependent callers; the intentional 503 is a release hold, not an authorized webhook cutover.

### Owner-gated rehearsal, not executed

1. Establish the exact candidate, independent acceptance authority, approved backup/restore proof and designated isolated Dev/restore-backed target. Reconcile migration identities and catalogue differences; review least-privilege grants, v2 RPC and quota contracts. No production migration.
2. Obtain specific authorization for isolated protected preview creation (custom domain excluded), non-production server credentials, explicit origin and Turnstile/quota configuration, with secrets owner-controlled. Bind designated test-only Stripe sandbox, not live. No Git access restoration, production alias or deployment in this stage.
3. Exercise synthetic contact, apply and assessment through real protected runtime: challenge failures, replay/quota handling, durable reference, operator review/response, authorization and cross-tenant denial. Confirm service-side validation, no false success, no real email or booking. Demonstrate record cleanup with separately authorized procedure.
4. Qualify pricing/onboarding using only designated sandbox fixtures, including invalid/mixed mode and unowned/expired session cases; verify no checkout creation, identity disclosure, entitlement or fulfilment from public status. Independently reconcile Shop/Deals/Insight boundaries, no actual order.
5. Record independent visual review of all 41 routes at controlled widths and exact-commit technical evidence. Owner/legal review remains outstanding. Before merge or production deployment, require a separately authorized release with explicit approved SHA and resolved recovery, schema, configuration and commercial gates.

No provider mutation, deployment, merge, migration, production write, live payment, or secret retrieval was performed.

First draft runtime revision `7f61644f8592039dea7de3b50fd0ba9e82d0ac90`: 20 isolated mocked handler assertions passed, full local pnpm check blocked by the four existing dependency trust downgrades. Security run 52762160324 failed on one Semgrep non-literal-regexp finding (no scanner errors; CodeQL passed). Replace the generated regex with a fixed literal that captures key mode and compares it against the explicit mode; no scanner exception or workflow change. Fresh exact-head CI is mandatory.
