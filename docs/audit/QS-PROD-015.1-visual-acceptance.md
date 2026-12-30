# QS-PROD-015.1 — Corporate visual acceptance and remediation

## Evidence basis

Reviewed the exact-head GitHub Actions archive for d16b5839f576156bfa92a092cae3092ab0cf644a (PR #230), artifact 18133854741, SHA-256 48b8c3a091b0022163804c7fc9db0802d5d096c216507344245d4df1e5c92b74. The archive was downloaded, its digest independently recomputed, and the repository's local manifest verifier accepted all 480 supporting records and 393 passing checks. Viewed full-page reduced-scale overview images of all 42 routes (41 content plus not-found) at 375 and 1440 CSS pixels, 84 images. This is engineering visual review, not independent human acceptance or an accessibility certification.

## Approved benchmarking criteria

Apple: image-led storytelling, headline balance, paired concise calls to action (https://www.apple.com/). Stripe: clearly scoped commercial pathways and product relationships (https://stripe.com/). Vercel: precise engineering messaging, useful interactions and clearly separated states (https://vercel.com/platform). Microsoft: industry-specific use cases and solutions tied to customer outcomes (https://blogs.microsoft.com/blog/2021/02/24/new-industry-clouds-offer-launchpad-for-innovation/). Shopify: merchant/commerce journey clarity (https://www.shopify.com/ng). Cloudflare: transparent trust and concrete evidence (https://www.cloudflare.com/trust-hub/). Google: findability and accessibility (https://www.about.google/intl/stories/accessibility/products-features/). Apply principles, not proprietary assets or UI copies. 9/10+ target NOT certified.

## Route-level visual review (pre-remediation head)

| Routes inspected | Observations / disposition |
| --- | --- |
| / | Consistent two-column desktop, stacked mobile; hero title and CTA readable, but generic abstract card visuals do not yet equal image-led benchmark depth. Tighten mobile hero and section rhythm. |
| /platform | Fourth tile stranded in three-column grid; excessive blank space on mobile. Recompose four cards into two balanced desktop rows and intrinsic mobile cards. |
| /discover, /build, /operate, /scale | Coherent common operating sequence, readable mobile stage grids. Overlong vertical spacing; duplicate assessment destination on Scale. Compact section rhythm and remove duplicate CTA. |
| /edge | Approved cinematic backdrop visible; fictional decision interface and authority boundary legible. Reduce mobile section gaps, keep image and state semantics. |
| /business | Service and demo content present; very long mobile path and multiple similarly weighted sections. Tighten vertical rhythm, retain authorized service and workspace boundaries. |
| /commerce | Five departments and stage interaction visible. No approved Commerce image; do not introduce unapproved 283.png or unverified stock. Shop catalogue availability remains external. |
| /deal | Approved backdrop visible; mobile "commitments" broke mid-word in large editorial statement. Shorter statement plus responsive type; preserve explicit no-live-escrow wording. |
| /opportunities | Approved backdrop visible; practical enquiry categories and steps; tighten heading separation and restore numbered next steps. |
| /research, /careers | Distinct truthful editorial content, but sparse repetitive card grid; intrinsic cards. No invented publications or vacancies. |
| /about | Clear operating principles; mobile section density and oversized statement improved. No fabricated customer proof. |
| /security | Structured trust content and disclosure; independent security claims require real evidence. No invented compliance certifications. |
| /privacy, /terms, /cookies | Full document and desktop index visible; preserve approved policy text. Legal adequacy remains an owner/legal review matter. |
| /assessment | Approved image visible; introductory conversion and human-review boundary present. No live submission performed. |
| /demo/experience, /demo/operations | Demonstration labels and empty states visible; not production customer or outcome evidence. |
| /contact, /apply | Clear forms and truthful instructions, excessive spacing above form tightened. Actual hosted submission not exercised. |
| /outside-the-map | Noindex fallback with recovery action; genuine hosted HTTP 404 status still unverified. |
| /intelligence, /knowledge, /policies, /workflows, /escalations | Specific examples and deliverables present; repeated oversized fixed-height capability cards and legacy forest surface; intrinsic neutral cards. |
| /integrations, /qualification, /operations, /workflow-routing | Concrete governance scenarios; same grid and spacing issue; intrinsic neutral cards. No external integrations asserted active. |
| /industries, /industries/roofing, /industries/solar, /industries/dental, /industries/professional-services | Sector-specific scenarios and review requirements, two-card industry pages previously left unused desktop column. Balanced grid; no claim of real client engagements. |
| /process | Realistic implementation steps, but repeated oversized mobile cards; balanced intrinsic layout. |
| /pricing | Long headline "implementation" broke into orphan letter at mobile width. Shorter heading; no payment authority change. |
| /onboarding | Missing-session state visible, no false payment proof; preserve. |
| /product-discovery | Three decisions and session-local working view visible; preserve functional state, no live customer claims. |

## Remediation and next gate

Canonical brand token authority gains a Corporate-only institutional mode using existing stone family surfaces/borders/focus roles (no new palette, root or Shop change, no functional state color change). Layout corrections use responsive intrinsic card heights, balanced two/four-card grids, shorter transactional heading and commercial statement, tighter mobile section rhythm, meaningful CTA targets and list spacing. Existing four approved WebP blobs and QVS wordmark are unchanged. Added regression assertion for Scale CTA and rendered assertions for word fragmentation, card minimum height and platform row balance. Diagnostic unthrottled local LCP/CLS observations are collected, not represented as field data or proof of INP. Full WCAG 2.2 AA, field LCP <= 2.5s / INP <= 200ms / CLS <= 0.1, and native-device/manual screen-reader evaluation remain pending.

Exact-head CI must rerun, new screenshot evidence must be visually reviewed, and independent human acceptance must be recorded before merge authorization. Hosted runtime, real commercial conversion, production performance and custom-domain checks require separately approved release activity. No merge, deployment, permissions, provider, migration or production data mutation authorized.
