# QS-GLOBAL-001.4 — QVS vs Forest candidate acceptance evidence

Date: 2026-12-23
Status: PARTIAL PASS / PALETTE MIGRATION NOT AUTHORIZED
Repository: quinceforge/quincestone
Exact preview commit: 54e92864b0652883b3a8015282b770578cc900e2
Vercel preview: dpl_F1Vqiuv3S3QpwHgi5WQrKiuDYm8s (READY, target null)
Current canonical source: packages/config/src/brand.css
Candidate preview: apps/web/public/design-review/global-palette.html

## Decision boundary
Approval to view or compare the candidate does not authorize a global production migration. No production token changes, app deployments, merges, payment or database operations are part of this review.

## Actual token systems
Existing QVS approved: absolute black #080808, architectural white #FAFAFA, graphite #25272B, titanium #8D9196, platinum #DCE0E4.
Requested Forest candidate: Forest #146B5A, Charcoal #18221E, Chalk #F5F2E9, Pure White #FFFFFF, Mineral #DFE8E1, Deep Forest #10231D, Quince #D9AA47, Mint #83CBB2.
Existing typography remains Geist / Inter / system sans; Geist Mono / IBM Plex Mono for technical use. No font replacement authorized.

## Calculated contrast ratios
WCAG relative luminance sRGB calculation; AA normal text threshold 4.5:1, large text 3:1.
- QVS #FAFAFA on #080808: 19.19:1 PASS
- QVS #DCE0E4 on #25272B: 11.27:1 PASS
- QVS #8D9196 on #080808: 6.32:1 PASS
- Candidate #FFFFFF on #146B5A: 6.40:1 PASS
- Candidate #146B5A on #F5F2E9: 5.72:1 PASS
- Candidate #18221E on #F5F2E9: 14.58:1 PASS
- Candidate #83CBB2 on #146B5A: 3.40:1 FAIL normal text, PASS large text
- Candidate #D9AA47 on #10231D: 7.65:1 PASS
- Candidate #DFE8E1 on #10231D: 13.10:1 PASS

These are static token pair checks, not complete WCAG 2.2 AA certification. Actual images, overlays, hover, disabled, focus, forms, error states and charts require browser checks.

## Proposed role allocation (NOT approved production policy)
- Institutional QVS: Corporate and Edge cinematic pages, technical authority, high-trust operational evidence.
- Forest candidate: Shop and Personal customer surfaces, optional commercial/editorial sections.
- Business, Deals and Admin: semantic neutral surfaces with restrained brand accents.
- Shared: logo geometry, font stacks, spacing, focus/interaction patterns, component accessibility and product-specific authorization boundaries.
- Mint on Forest: avoid normal-sized text. Quince should not be a generic success indicator.

## Acceptance prerequisites
1. Capture actual responsive rendered matrix for Corporate, Shop, Business and Admin candidate at 390/430/768/1024/1440.
2. Verify contrast over all background images and each interactive state, including focus.
3. Audit cross-app React 18/19 shared primitives and CSS specificity.
4. Verify no auth, RLS, publication, payment, checkout, or audit behavior changes.
5. Obtain independent review and explicit palette decision before migration.
6. Reconcile canonical source and README regression separately; no silent change to main.

## Verdict
PARTIAL PASS: verified source, preview READY, contrast evidence. BLOCKED: global migration and production authorization. No global production changes.
