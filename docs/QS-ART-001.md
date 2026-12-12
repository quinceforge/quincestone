# QS-ART-001 — Artemis assurance foundation

Baseline: `6f76e846d7b7d57b588ddd0ffac2f0a87ba45d93`. Artemis is Quincestone's independent assurance capability, not a runtime authority or an assumed third-party package.

## Reuse first

Existing `scripts/certify-render.mjs` and `.github/workflows/controlled-width.yml` provide Chromium, axe-core, eight viewport widths, native zoom, fixture-isolated browser checks, screenshots and JSON evidence. Existing Vitest and root `pnpm check` provide static and behavioral checks. Preserve these gates. Browser fixtures are not live identity or persistence proof.

## Implementation gates

1. Add a dependency-free evidence validator with exact SHA binding, nonempty results, explicit failure detection and negative self-tests. Integrate with existing browser certification without weakening its exit status.
2. Run positive and deliberately failing fixtures; require CI evidence artifacts and exact source SHA. Missing or malformed evidence fails closed.
3. Extend browser coverage to Shop, Account, Deals and Admin using safe fixtures; add API contracts when implemented. Test authorization denial, ownership, replay and payment state in isolated nonproduction environments only.
4. Record independent review of test coverage and results. No self-certification, live financial operations, production data mutation or automatic release.

## Acceptance

Foundation requires passing self-tests, a successful exact-source browser run and an independently reviewed failure demonstration. Full operational assurance additionally requires verified API, authentication, authorization and commercial journeys. Missing credentials or environments remain BLOCKED; no claim of installation or production readiness follows from documentation alone.

## Recovery

Verify branch head and existing files before resuming. Keep this work separate from active README, commerce and QVS PRs. Record exact commits, CI runs and limitations before advancing QS-ALIGN-003.
