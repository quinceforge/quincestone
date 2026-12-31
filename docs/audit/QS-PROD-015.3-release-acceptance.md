# QS-PROD-015.3 — commercial readiness and acceptance

Parent candidate: 5a130d195034acb1f0c2b3624f3d7eedd49bd435; canonical main b856602209dd8935717d9adbca1a24387ffd4f7a.
Scope: Corporate source and exact-head testing only. No merge, deployment, production migration, permission change, provider change, live submissions or payment.

## Blocking discovery: hosted conversion

Read-only metadata query to the authenticated canonical Supabase project named `quincestone` (not Dev) returned existing `assessment_requests`, `contact_messages`, `implementation_applications` relations; `to_regprocedure('public.submit_public_form(text,jsonb)')` returned null and anonymous execution false. No customer data accessed. The Corporate transport calls this endpoint, and the definition exists only in `supabase/migrations_pending/20260913100000_edge_assessment_runtime.sql`. Thus online intake cannot be qualified on production. Do not fall back to direct table insert or bypass RLS, and do not enable the pending security-definer function as-is.

The old assessment serialized nested data as a string while the pending function expects a JSON object. The candidate corrects the payload contract and requires a valid UUID receipt, preserves input on an unconfirmed result, prevents concurrent requests and directs customers to the existing public email channel. That path is not proof of mailbox delivery; human follow-up must be verified separately. Do not treat the heuristic client report as a reviewed decision.

Fixture tests cover malformed/missing references, missing endpoint, transport exception, no configuration, nested payload and full assessment journey through failed receipt. The pending migration requires separate architecture/security review: server validation, abuse controls, minimal anonymous permissions, RLS, durable idempotency, review queue, and an isolated restoration-backed runtime test before any production application. No migration or new security definer authored in this scope.

## Editorial and accessible interaction

All 22 practical context routes retain distinct examples and now include route-specific decision questions, preparation guidance and a relevant existing destination. Industry and company treatments differ without adding unverified testimonials or fabricated products. Research/careers no longer label institutional statements as fictional scenarios. Edge, Business, Commerce and all four pillars expose a single tab stop per tablist, selected tab/panel associations and keyboard navigation. Approved four imagery blobs and institutional identity unchanged; two original concepts still pending owner approval.

## Release gates

Rerun four exact-head workflows, verify manifest/digests and view affected renders. Never infer independent acceptance from workflow success. The seven benchmark references inform quality, architecture, commerce, trust and accessibility; no numerical parity claim. Hosted conversion and full native device/manual WCAG validation remain blocked until separate authorized verification. Owner must review new imagery and independently accept the exact candidate or explicitly extend QS-ART-007. Do not merge or deploy.
