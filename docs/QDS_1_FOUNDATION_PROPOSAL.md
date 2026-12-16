# QDS 1.0 — Architectural Intelligence

Status: PLANNED. Owner-approved creative direction; technical activation requires reviewed migration and verification. Existing brand.css remains the sole runtime token authority. This document is a migration specification, not a competing runtime palette.

## Constitution
Quiet sophistication, visible intelligence, enduring identity. Expansive when communicating; precise when operating. Preserve official identity assets, product boundaries, authorization, real data and checkout behavior.

## Proposed foundations
| Role | Value |
|---|---|
| Obsidian | #101310 |
| Porcelain | #F5F4EF |
| Forest | #183D32 |
| Botanical | #C4F5A5 |
| Mineral | #D6D9D1 |
| Graphite | #646D67 |
| Carbon | #080B09 |
| Mist | #E8EBE5 |
| White | #FFFFFF |
| Dark raised | #1C241F |
| Dark secondary text | #B4BDB5 |
| Success | #237A4B |
| Warning | #B7791F |
| Error | #C44343 |
| Information | #376DB5 |

Map primitives to semantic surface, text, border, action, focus and status roles in existing brand.css; independently test light/dark foreground/background pairs. Functional hues are not automatically suitable text colors. Use neutral primary actions and selective botanical accents. Never rely on color alone.

## Typography
Geist primary, Inter/system fallback; Instrument Serif editorial only; Geist Mono technical identifiers; locale-appropriate Noto fallbacks. Verify font licensing, loading, coverage and layout shift before adoption. Weights 400/500/600. Sizes desktop/mobile in px: display XL 88/48, L 72/40, M 56/36, H1 48/32, H2 36/28, H3 28/24, H4 22/20, H5 18/18, lead 18, body 16, small 14, caption 12, micro 11. Implement fluid rem-based scales. Display leading 1.02 tracking -.045em; headings 1.15/-.025em; editorial 1.10/-.02em; body 1.60/-.005em; dense 1.40/0; captions 1.45/.01em; uppercase labels 1.40/.08em; mono 1.50/0. Reading measure 55–75ch; tabular numerals for comparable data.

## Layout
Spacing px: 4,8,12,16,20,24,32,40,48,64,80,96,128,160. Grid 4/8/12 columns mobile/tablet/desktop; gutters 20/32/48–80px; content 1280px, expanded 1600px, editorial 680–760px. Radii 0/4/8/12/16/20/24/full; 1px structural borders; tonal elevation before shadows. Controls 32/40/48/56/64px; touch targets preferably 44px minimum. Icons Lucide 16/20/24/32–48px, consistent 1.5–2px stroke. Motion 80/140/240/400/800ms, cinematic 1200ms+ only for campaigns; easing cubic-bezier(.2,.7,.2,1); reduced motion removes nonessential movement.

## Surface expressions
Corporate: institutional editorial. Shop: product-first porcelain, truthful inventory and purchase clarity. Business: operational precision. Deals: negotiated commerce peer. Edge: governed intelligence. Account: quiet personal control. Admin: dense internal governance. Authentication and checkout: focused and accessible. No product boundary changes.

## Components and content
Extend existing shared UI primitives; no duplicate library. Cover actions, forms, navigation, commerce, data, feedback, overlays, identity, content, layout, intelligence, governance and localization. Document hover/focus/active/disabled/loading/error/selected states as applicable. Sentence case, explicit action labels, truthful status and empty states. Use authentic product imagery, architectural light, restrained composition and existing official marks. No fabricated metrics, products, reviews or urgency.

## Migration sequence
1. QDS-001 constitution and source reconciliation.
2. QDS-002 canonical tokens and fonts; preserve compatibility aliases.
3. QDS-003 themes, spacing, geometry and responsive layouts.
4. QDS-004 shared accessible components.
5. QDS-005 Corporate; QDS-006 Shop/checkout; QDS-007 Business/Deals; QDS-008 Edge; QDS-009 Account/auth; QDS-010 Admin.
6. QDS-011 marketing and cinematic identity; QDS-012 independent certification and controlled activation.

## Acceptance
Inspect main and open PRs before implementation; reconcile existing QVS/QEU authority and consumers. No new runtime token authority. Validate WCAG 2.2 AA contrast, keyboard, screen readers, zoom, reduced motion, RTL and long translations; responsive widths 320–1728px; light/dark; visual regression; functional and security journeys; performance and font loading. Run pnpm check and required CI, record exact SHA and preview evidence, independent design/engineering review, then controlled merge and deployment with rollback. No paid dependencies required. No activation or certification claimed by this document.
