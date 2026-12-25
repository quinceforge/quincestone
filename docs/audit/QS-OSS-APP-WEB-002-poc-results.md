# QS-OSS-APP-WEB-002 — Bounded open-source PoC decisions

Status: ISOLATED SOURCE PROOFS, NOT UPSTREAM INSTALLATIONS. No hosted deployment, merge or production change.

## Upstream source inspection
- twentyhq/twenty: repository LICENSE states predominantly AGPLv3 with commercial-license files and some MIT packages; monorepo package manager Yarn 4, Node 26. Wholesale integration into Quincestone's pnpm/Next/Supabase estate is not a small dependency addition.
- payloadcms/payload: pnpm monorepo and Next.js-oriented authoring platform; the root LICENSE file was not found by the connector. Exact package license and commercial terms must be checked before adoption. Quincestone Corporate currently runs Vite/React.
- saleor/saleor: BSD-3-Clause core; Python commerce backend. Would duplicate canonical Shop/Supabase order and payment authority if installed as an operational backend.
- No third-party source copied, forked or deployed.

## Measurable bounded proofs
- apps/app/src/lib/oss-crm-projection.ts + tests: mock-only opportunity-to-CRM projection. Preserves canonical workspace scope and integer money; rejects cross-tenant, forged scope, invalid stages and prices.
- apps/web/src/lib/oss-editorial-contract.ts + tests: mock-only editorial projection; refuses drafts and unapproved publication, validates canonical Corporate paths.
- These are interoperability contracts, not Twenty/Payload running. Test execution must be verified by exact-commit CI; source commit alone is not proof.

## Preliminary adoption decisions
- Twenty: **HOLD wholesale**; consider isolated external CRM integration only after license, tenancy, data synchronization and operational cost review.
- Payload: **EVALUATE editorial API**; do not migrate Vite Corporate to Next.js simply to install a CMS. Validate exact license and source API.
- Saleor/Vendure: **REFERENCE ONLY** for Personal order/return lifecycle; avoid second order/payment ledger.
- Existing Supabase remains authoritative; QVS remains canonical; all publication and workspace actions remain server-authorized.

## Next gates
1. Run App/Web tests and exact-source Quality, Security and Proof checks.
2. Audit upstream specific versions, licenses, security and upgrade cadence.
3. Build disposable Twenty/Payload integration fixtures only if license and architecture gates pass.
4. Benchmark implementation effort, cold start, deployment cost, data ownership and tenant isolation.
5. Independent review before adoption; no production release without owner authorization.
