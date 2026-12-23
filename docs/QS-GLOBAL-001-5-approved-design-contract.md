# QS-GLOBAL-001.5 — Approved QVS master and commercial candidate contract

Status: DESIGN DIRECTION APPROVED / PRODUCTION MIGRATION NOT AUTHORIZED
Repository: quinceforge/quincestone
Canonical token authority: packages/config/src/brand.css
Opt-in candidate: packages/config/src/commercial-candidate.css
Evidence: docs/QS-GLOBAL-001-4-palette-comparison.md

## Decision
The user approved QVS absolute-black, graphite, titanium, platinum and architectural white as the **master institutional identity**. Forest is a controlled **secondary commercial palette** for appropriate customer-facing experiences, particularly Shop and Personal. The original logo geometry and existing Geist/Inter font stacks remain unchanged.

This is an approval of visual direction only, not a global production release, migration, merge or live payment/product change.

## Ownership
- QVS master: Corporate institutional identity, Edge and high-trust technical/operational experiences.
- Commercial candidate: Shop and Personal; evaluate selective customer-facing surfaces only.
- Business, Deals and Admin: neutral, semantic, authority-aware operational surfaces; no forced recoloring.
- Cross-app shared components: accessibility, spacing, typography, interaction, states and brand assets, with application-specific behavior preserved.

## Candidate implementation
The candidate token file uses :root[data-qs-experience="commercial-candidate"] and unique --qs-commerce-* variables. It does not override existing --qs-bg-*, --qs-accent, --qs-font-* or QVS canonical variables. It is not imported by production entrypoints.

## Acceptance gates
1. Compare exact rendered QVS and Forest candidates across Corporate, Shop, Personal, Business and Admin at 390, 430, 768, 1024 and 1440 px.
2. Check WCAG 2.2 AA contrast, focus, keyboard, labels, error/disabled states and reduced motion.
3. Verify shared UI behavior with React 18 (Corporate) and React 19 (Shop/App/Admin/Deals).
4. Audit brand imports and CSS precedence; avoid undocumented relative cross-app imports.
5. Preserve RLS, tenant authorization, payment/webhook idempotency, order state, catalogue publication and audit evidence.
6. Obtain independent exact-source acceptance and explicit application-specific release authorization.

## Known limitation
Mint #83CBB2 on Forest #146B5A is 3.40:1: not sufficient for normal text under WCAG AA. Do not use that pairing for small labels or controls.

## Verdict
PARTIAL PASS: design direction accepted, candidate semantic tokens isolated. BLOCKED: global rollout and production changes until rendered acceptance and separate release approval.
