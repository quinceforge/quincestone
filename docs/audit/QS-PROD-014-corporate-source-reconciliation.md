# QS-PROD-014 — Corporate source reconciliation

Status: AUDIT / PRODUCTION HOLD. No merge, deploy, domain or Git connection changes.

## Verified source facts
- Canonical main: 79f2c0a783c28a9bec969f6acd95b2dc84d67b74.
- Corporate production deployment dpl_J5mLxAAcHvD1APDsGJHuh1U3RJ3t READY, source 41ff8cd9232b86b5be72d29e636e8131eab48c99 on codex/account-retirement.
- Newer nonproduction Corporate build 3e23af26e733143cdd1bb50be464c5b6faee0550 exists.
- Current codex/account-retirement compared with main: DIVERGED, 280 commits ahead, 13 behind; 41 apps/web paths differ.
- Confirmed apps/web/src/App.tsx, components/Layout.tsx and CorporateFooter.tsx differ by Git blob SHA between main and account-retirement.
- Corporate domains quincestone.com (308 to www) and www.quincestone.com verified and assigned to existing webquincestone project.
- Vercel stored Git link displays quinceweb/quincestone, while recent deployment metadata records quinceforge/quincestone; cosmetic reconnect is not an acceptable substitute for source reconciliation.

## Acceptance work
1. Diff and classify all Corporate route/navigation/SEO/footer/hero changes; identify accepted vs unaccepted branches and upstream dependencies.
2. Preserve approved exact page backgrounds: Edge 282, Deals 284, Opportunities 285, Assessment 286; do not import unapproved Commerce 283.
3. Preserve QVS black/titanium/platinum institutional authority, controlled Forest commerce, existing logo and responsive hierarchy; no global redesign without review.
4. Confirm Corporate never renders Personal/Business App shell, Shop checkout, Deals authority or internal Admin.
5. Verify sitemap, canonical www host, links to shop.quincestone.com and app.quincestone.com, mobile navigation and truthful capabilities.
6. Run exact-source lint, typecheck, tests, build, browser responsive/keyboard/reduced-motion checks and independent acceptance.
7. Create a minimal reviewed Corporate-only integration candidate; never wholesale merge the 280-commit divergent branch.

## Decision
HOLD. No production release before exact-source acceptance and explicit owner authorization.
