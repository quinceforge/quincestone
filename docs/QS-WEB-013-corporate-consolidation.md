# QS-WEB-013 — Corporate marketing consolidation record

Status: SOURCE IMPLEMENTED / ACCEPTANCE PENDING
Repository: quinceforge/quincestone
Branch: codex/account-retirement
Production policy: No promotion until exact-head CI and rendered browser acceptance pass.

## Approved institutional constraints
- Preserve canonical Quincestone wordmark and approved absolute black, titanium, platinum and white design system.
- Corporate is a public discovery and commercial acquisition site, not an installable application.
- Personal account operations belong in app.quincestone.com; shopping operations belong in shop.quincestone.com.
- No fabricated customer proof, live integrations, products, supplier commitments or commercial results.
- Preserve existing deep routes and legal access; never remove functioning backend or App behavior during a Corporate marketing refactor.

## Delivered source changes
- Four-group Corporate header and four-group Corporate footer.
- Account profile icon and account utility navigation removed from Corporate.
- Corporate standalone PWA manifest link removed.
- Primary marketing Get started destination routed to the assessment experience.
- Homepage assessment and Shop conversion pathways.
- Dedicated Opportunities page with four distinct pathways, qualified claims and assessment CTA.
- Opportunities integrated into Commerce navigation, search and footer.
- Commerce process tabs receive accessible panel association and keyboard interaction.
- Regression coverage for homepage conversion, opportunities and footer information architecture.
- Source test fixes for Testing Library types and controlled-width navigation selectors.

## Audit and benchmark evidence
TinyFish research: https://agent.tinyfish.ai/research/01a2a0d9-e8d5-78fb-9d1b-eda49b47eb41
TinyFish live browser QA: https://agent.tinyfish.ai/runs/d64b11d9-fbe1-439d-b717-6d55dade0181

Benchmarks: Robinhood for CTA discipline, Apple for storytelling, Vercel for design precision, Stripe for enterprise positioning, Shopify for business conversion, Linear for interaction restraint, Google Store and Amazon for commerce discovery.

## Remaining work and release gates
1. Exact-source quality, database, security, rendered-width and Artemis evidence checks.
2. Real browser test of the 11-step assessment through successful delivery; do not submit production test leads without an approved test procedure.
3. Validate all Corporate routes, mobile navigation at 320–430px, keyboard focus, color contrast and reduced motion.
4. Audit pricing/onboarding/apply legacy routes and decide whether to retain, redirect or rewrite without breaking inbound links.
5. Complete Business, Edge, Commerce and Deal marketing content refinement with truthful readiness claims.
6. Verify production target build and domain aliases; post-deployment logs and rollback readiness.
7. Do not merge unrelated App or backend work merely to release Corporate marketing.

This is an engineering record, not an independent acceptance verdict.
