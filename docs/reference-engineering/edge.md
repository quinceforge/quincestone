# Reference engineering: Edge intake authority and recovery

Public documentation studied for the Edge installation authority and recovery workstream (2026-12-07). Only principles are transferred. No code, configuration, naming or branding was copied, and no infrastructure was added because a reference uses it.

## 1. Stripe idempotent requests

### Source and evidence

- Stripe API reference, Idempotent requests: https://docs.stripe.com/api/idempotent_requests
- Stripe engineering blog, Designing robust and predictable APIs with idempotency: https://stripe.com/blog/idempotency

### Observed architecture or workflow

The client generates a unique key per logical operation and resends it on retry. The server stores the first result for the key and returns it for later requests with the same key. A reused key with different parameters is rejected as an error rather than treated as a replay. A request with a key that is still in flight receives a conflict response instead of running twice.

### Transferable principle

The idempotency key names one logical operation, not one HTTP attempt. A replay must match the original parameters exactly; a mismatch is a client error that discloses nothing about the stored request. Concurrent duplicates must be told to retry, not executed twice.

### Quincestone current implementation

`edge_intake_receive` creates the interaction and its job once per `(workspace_id, idempotency_key)` with `on conflict do nothing`. A replay must match source, installation, channel session, customer and message or it raises `QE409` (HTTP 409 `idempotency_conflict`). A processed intake returns the same reference as a duplicate. A live claim returns 409 `interaction_in_progress` with `Retry-After`.

### Gap

Before this change (main 6f76e84 and PR #160) the binding check existed, but a failed or crashed attempt could not be retried at all (503 pending manual reconciliation), so the key did not yet give the client a safe retry.

### Proposed correction

Bind the key to a durable job with explicit states so a retry resumes the same operation (see section 3).

### Implementation evidence

`supabase/migrations/20261207020000_edge_intake_processing_state.sql`, `supabase/functions/_shared/edge-pipeline.ts`, `supabase/functions/_shared/edge-intake.ts` (`edgeIntakeErrorFromSqlState`).

### Acceptance tests

`supabase/tests/edge_intake_state_machine.sql` sections 1, 2 and 6; `supabase/tests/concurrency/edge_intake_single_result`; Vitest `apps/app/src/lib/edge-intake.test.ts` ("maps an idempotency collision to 409", "replays a processed intake").

### Licensing and security constraints

Public documentation only. Keys are opaque identifiers chosen by the client and confer no authority; they are workspace-scoped so one tenant's key cannot address another tenant's record.

## 2. Transactional outbox

### Source and evidence

- Chris Richardson, Pattern: Transactional outbox: https://microservices.io/patterns/data/transactional-outbox.html

### Observed architecture or workflow

A service that must update its database and announce the change writes the business rows and an outbox event in the same database transaction. A separate relay publishes outbox events. There is never a committed business change without its event, nor an event for a change that rolled back.

### Transferable principle

Every side effect of one logical step commits atomically with the state change that records the step as done. Anything that cannot join the transaction is derived from committed rows afterwards.

### Quincestone current implementation

`edge_intake_complete` writes the trace, optional Human Review, interaction outcome, the canonical `edge.intake_processed` event in `public.events` and the `processed` job state in one transaction, after re-verifying the claim token and installation status.

### Gap

The previous pipeline issued four separate writes (interaction, trace, review, interaction update) from the function. A crash between them left a partial record.

### Proposed correction

Move all writes into one database function; keep the decision computation read-only outside it. No message broker or relay is added: the existing `events` table is the ledger and has no external consumer that needs one.

### Implementation evidence

`public.edge_intake_complete` and `private.edge_intake_fail_terminal` in migration `20261207020000`. The pipeline source contains no `insert`, `update`, `upsert` or `delete` call (asserted by `edge-gateway-contract.test.ts`).

### Acceptance tests

`supabase/tests/edge_intake_state_machine.sql` section 6 (one trace, review and event; job processed); `supabase/tests/concurrency/edge_intake_single_result` and `edge_intake_crash_resume`.

### Licensing and security constraints

Pattern description only; no Eventuate or other product is used. Events carry no message text or customer content.

## 3. Temporal activity timeouts and retries

### Source and evidence

- Temporal, Detecting Activity failures: https://docs.temporal.io/encyclopedia/detecting-activity-failures
- Temporal, Activity Execution: https://docs.temporal.io/activity-execution

### Observed architecture or workflow

The server cannot observe a crashed worker directly; it relies on a start-to-close timeout to declare an attempt lost and schedule a retry under a retry policy with a maximum number of attempts. Non-retryable errors fail the execution immediately.

### Transferable principle

Ownership of in-flight work must expire. Recovery is driven by a lease and an attempt budget recorded durably, and a worker whose lease was taken over must not be able to commit.

### Quincestone current implementation

`edge_intake_claim` grants a 60 second lease with a fresh random claim token and increments `attempts`. An expired lease can be re-claimed by the next retry. `edge_intake_complete` refuses a stale token with `QE423`. `edge_intake_fail` records `failed_retryable` until `max_attempts` (5), then `failed_terminal`.

### Gap

Previously a failed interaction stayed `failed` forever and a crashed one stayed `received` with no owner and no retry path.

### Proposed correction

Lease plus token plus attempt budget, as implemented. A background sweeper that re-drives abandoned jobs without a client retry is **DEFERRED**; abandoned jobs are queryable through `edge_intake_jobs_reconcile_idx`.

### Implementation evidence

`private.edge_intake_jobs` columns `claim_token`, `lease_expires_at`, `attempts`, `max_attempts`; functions `edge_intake_claim`, `edge_intake_fail`.

### Acceptance tests

`supabase/tests/edge_intake_state_machine.sql` sections 3 to 5 and 7; `supabase/tests/concurrency/edge_intake_crash_resume` (eight sessions resume one crashed intake, attempt 2, stale token never reissued).

### Licensing and security constraints

Documentation only; no Temporal or Inngest service is introduced. Claim tokens never leave the server and are stored only in a private table.

## 4. Cloudflare client IP headers

### Source and evidence

- Cloudflare HTTP headers: https://developers.cloudflare.com/fundamentals/reference/http-headers/
- Supabase Edge Functions architecture (global API gateway in front of functions): https://supabase.com/docs/guides/functions/architecture
- Supabase CLI issue noting the local gateway adds no forwarding headers: https://github.com/supabase/cli/issues/7275

### Observed architecture or workflow

Cloudflare sends `CF-Connecting-IP` from its edge to the origin as the single address that connected to Cloudflare. For `X-Forwarded-For`, Cloudflare appends the connecting address to any value the client already sent, and recommends `CF-Connecting-IP` over `X-Forwarded-For` for the visitor address. Worker subrequests to other origins can set these headers, and Authenticated Origin Pulls are recommended to prove traffic came from one's own zone.

### Transferable principle

Trust exactly one header that the trusted proxy overwrites, validate its syntax, and never use the left-most `X-Forwarded-For` entry. When the trusted value is absent, degrade to a shared bucket rather than to a client-chosen identity.

### Quincestone current implementation

`trustedClientAddress` reads only `CF-Connecting-IP`, accepts only a syntactically valid IPv4 or IPv6 address, and returns null otherwise. The gateway fingerprints `installation:address` (or `installation:unattributed`) and stores only the hash. `edge-intelligence` uses the same helper.

### Gap

Main and PR #160 fell back to the left-most `X-Forwarded-For` value when `CF-Connecting-IP` was missing, which any client can forge to rotate rate-limit identities. Supabase does not publicly document which forwarding headers hosted Edge Functions receive.

### Proposed correction

As implemented, plus a post-deployment probe on the canonical `quincestone` project to confirm `CF-Connecting-IP` arrives unmodified. That probe is **BLOCKED** on provider access. Because the installation-wide limit does not depend on the address, a wrong or missing header cannot lift total intake above the installation budget.

### Implementation evidence

`supabase/functions/_shared/edge-intake.ts` (`TRUSTED_CLIENT_IP_HEADER`, `trustedClientAddress`), `supabase/functions/edge-channel-gateway/index.ts`, `supabase/functions/edge-intelligence/index.ts`.

### Acceptance tests

Vitest "Edge trusted client address" (ignores `X-Forwarded-For`, `X-Real-IP`, `True-Client-IP`, `Forwarded`; rejects lists and malformed values) and the contract test forbidding `headers.get` of forgeable headers in both functions.

### Licensing and security constraints

Documentation only. Raw addresses are never persisted or logged.

## 5. Envoy trusted hops for X-Forwarded-For

### Source and evidence

- Envoy HTTP header manipulation, `x-forwarded-for`: https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_conn_man/headers
- Envoy XFF original IP detection, `xff_num_trusted_hops`: https://www.envoyproxy.io/docs/envoy/latest/api-v3/extensions/http/original_ip_detection/xff/v3/xff.proto

### Observed architecture or workflow

Envoy determines the original client address from the right side of `X-Forwarded-For`, skipping only a configured number of trusted hops; everything further left is client-supplied and untrusted. Alternatively a list of trusted proxy CIDRs is configured.

### Transferable principle

Address derivation from a forwarding chain is only safe with an explicit, deployment-specific count or allowlist of trusted proxies. Without that configuration, the chain must not be used at all.

### Quincestone current implementation

No trusted hop count or proxy CIDR list for the hosted gateway is known, so the chain is not used; the single overwritten `CF-Connecting-IP` header is used instead (section 4).

### Gap

None in source. The hosted proxy topology is unverified.

### Proposed correction

If a future gateway topology requires `X-Forwarded-For`, add an explicit trusted hop count from verified provider configuration and select from the right, never the left. Not needed now.

### Implementation evidence

Contract test `Edge trusted gateway boundary` in `apps/app/src/components/edge-gateway-contract.test.ts`.

### Acceptance tests

Same as section 4.

### Licensing and security constraints

Documentation only; Envoy is not added to the stack.
