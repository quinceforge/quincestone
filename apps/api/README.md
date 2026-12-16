# Quincestone API

Target: `api.quincestone.com`. Status: PLANNED; this directory establishes the application boundary, not a deployed service.

The API is shared Quincestone infrastructure, not another product, identity authority or backend. It uses the canonical backend and existing server-authoritative domain services. Existing internal routes need not migrate through it.

## Initial vertical slice

Implement a dependency-minimal TypeScript HTTP service with `/v1/health` and a versioned OpenAPI contract, explicit method handling, bounded request processing, safe errors and request correlation. Evaluate hosting and framework against existing repository conventions before adding dependencies. Health must not claim backend readiness or expose configuration.

Subsequent slices expose published catalogue only, scoped identity and resource authorization, governed checkout and orders, signed replay-safe webhooks, business and Deals capabilities, and governed Core/Edge integrations. Reuse existing commerce and payment work; never duplicate financial authority.

## Integration and acceptance

Use `@quincestone/api`, root pnpm workspace and lockfile, existing CI and Artemis. Test contract, method rejection, authentication, authorization, abuse and failure paths as applicable. No live credentials, DNS changes, deployment or new database in this slice.

## Ecosystem alignment

The approved target is web, shop, app, deals, admin and api. The existing Account application remains transitional until Personal migration, session and redirect parity, rollback and independent acceptance are verified and retirement explicitly authorized. The unified App owns Personal and authorized Business contexts. No dashboard domain or second identity. Reconcile institutional README and canonical instructions through the QS-ALIGN programme before retirement.
