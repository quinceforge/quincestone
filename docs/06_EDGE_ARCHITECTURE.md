# Quincestone — Edge Architecture

## Business installation boundary

Edge has two governed intake paths: authenticated Business OS intake (`edge-workspace`) and public business-channel intake (`edge-channel-gateway`). A public request supplies an opaque installation key and idempotency key. The gateway resolves the installation and workspace server-side, validates its active state and exact configured origin, applies durable rate control, then calls the same server-only operating pipeline used by authenticated intake. Browser-supplied workspace, role, policy, provider and authority claims are ignored.

Both intake paths enforce the 8,192-byte request limit on the streamed body, not just its declared length. A replay must match the original source, installation, channel session, customer and message within the workspace; conflicts return 409. Public receipts contain only a reference and fixed received acknowledgement, never a stored internal outcome or policy. These are source contracts; runtime deployment and end-to-end verification remain separate release gates.

## Intake processing state machine

Every Edge intake (public or authenticated) owns one row in `private.edge_intake_jobs`, created in the same transaction as its `interactions` row, keyed by `(workspace_id, idempotency_key)`. The row advances only through four service-role functions from migration `20261207020000_edge_intake_processing_state.sql`; no browser role can read or write it.

```mermaid
stateDiagram-v2
  [*] --> received: edge_intake_receive
  received --> processing: edge_intake_claim (lease, token, attempt + 1)
  failed_retryable --> processing: edge_intake_claim
  processing --> processing: lease expired, re-claimed (new token)
  processing --> processed: edge_intake_complete (one transaction)
  processing --> failed_retryable: edge_intake_fail (retryable, attempts left)
  processing --> failed_terminal: edge_intake_fail (terminal or attempts exhausted)
  received --> failed_terminal: claim after installation revocation
  processing --> failed_terminal: complete after installation revocation
  processed --> [*]
  failed_terminal --> [*]
```

| State | Meaning | Retry with the same idempotency key |
| --- | --- | --- |
| `received` | Interaction and job persisted; no processing side effect exists. | Claims and processes it. |
| `processing` | One worker holds a 60 second lease and a random claim token. | 409 `interaction_in_progress` while the lease is live; after expiry the next retry re-claims it (crash recovery). |
| `processed` | Trace, optional Human Review, interaction outcome and `edge.intake_processed` event committed together. | Returns the same reference as a duplicate; nothing is rewritten. |
| `failed_retryable` | An attempt failed before commit (for example a context read failed); nothing was written. | Claims and processes it again, up to `max_attempts` (5). |
| `failed_terminal` | Installation revoked in flight, attempts exhausted, or a legacy partial write. Interaction status becomes `failed`, which raises the existing operational alert, and `edge.intake_failed` is recorded. | 409 `interaction_recovery_required`; requires human reconciliation. |

Recovery rules:

- The decision (intent, qualification, knowledge, policy, route, escalation) is computed read-only between claim and complete. `edge_intake_complete` re-verifies the claim token and the installation status, then writes trace, review, interaction outcome, event and state in one transaction. A crash anywhere before that commit leaves no partial record.
- The trace id is `qn_<interaction id>`, so the existing unique constraint on `intelligence_traces.trace_id` also enforces one trace per intake. The pipeline creates no customer records; authenticated customer creation stays deduplicated by `customers_workspace_email_uidx`.
- A worker that lost its claim (lease expired and another worker took over) gets `QE423` and must not write. Concurrency tests prove that 8 sessions racing on one new intake, or on one crashed intake, leave exactly one trace and one review.
- A stale `received` or `processing` job with no client retry is visible through `edge_intake_jobs_reconcile_idx`; an automatic sweeper is **DEFERRED**.
- Rows that predate this migration were backfilled: completed outcomes as `processed`, untouched `received` rows as `failed_retryable`, and failed or partially written rows as `failed_terminal` (`legacy_failed` or `legacy_partial_write`) for human reconciliation.

## Installation-wide rate limits

The gateway calls `consume_edge_installation_quota` (migration `20261207020100`) before reading the body. In one transaction it increments the per-client counter (`private.edge_intake_rate_limits`, keyed by installation, client fingerprint and window) and then the installation-wide counter (`private.edge_installation_rate_windows`, keyed by installation and window). Each counter is a single upserted row, so concurrent requests on any number of function instances serialise on its row lock; no per-instance memory is used. A client over its own budget is rejected without spending installation capacity. Initial limits are 20 requests per client and 120 per installation per 60 second window; they are not yet tuned against observed traffic. Rejections return 429 with `Retry-After`. A revoked or disabled installation has no capacity. `consume_edge_intake_quota` is **SUPERSEDED** and retained only for gateways deployed from older source. Pruning old windows is an owner-only function; scheduling it is **DEFERRED**.

## Trusted gateway boundary

- **Client address:** only `CF-Connecting-IP` is read (`trustedClientAddress` in `supabase/functions/_shared/edge-intake.ts`). Cloudflare sets it on traffic from its edge to the origin as a single address. `X-Forwarded-For` is never read because Cloudflare appends to a client-supplied value, leaving the left-most entry attacker-controlled. `Forwarded`, `X-Real-IP`, `True-Client-IP` and `X-Forwarded-Host` are ignored. A missing or malformed value falls into one shared `unattributed` client bucket; the installation-wide limit still applies. Only a one-way fingerprint of installation and address is stored. That the hosted Supabase gateway delivers `CF-Connecting-IP` unmodified to Edge Functions is **BLOCKED** on a probe against the canonical `quincestone` project; local Supabase CLI sets no forwarding header, so local requests are `unattributed`.
- **Origin:** the browser-set `Origin` header is matched exactly against the installation allowlist. It is never derived from proxy headers or `Referer`. It is a CORS and defense-in-depth control: non-browser clients can send any value, so it confers no authority.
- **Revocation:** `edge_intake_receive`, `edge_intake_claim` and `edge_intake_complete` each re-check that the installation is `active` and bound to the workspace while holding a `FOR SHARE` lock on its row. A revocation either commits first and is seen, or waits until the in-flight transaction commits. A request received before revocation but completed after it ends `failed_terminal` with no trace or review; new receipts fail with 404. The revocation race concurrency test asserts that no receive, claim or completion that started after the revocation committed succeeds.

The embed is a framework-independent script with isolated styles. It retains failed input and the same idempotency key for safe retry. A returned reference means the canonical interaction was persisted; it does not mean the business approved or executed an action.

The first slice is single-message intake. Classification is deterministic and knowledge matching is lexical. It is not semantic RAG, autonomous execution or binding advice. Future channel adapters must enter through the same installation, workspace, event and human-authority contracts.

Edge operates inside the shared `quincestone` Supabase backend boundary. It may recommend, route, and orchestrate through Core contracts, but it does not own a separate identity, database, policy authority, or provider source of truth. See [One Quincestone Backend](03_ONE_QUINCESTONE_BACKEND.md).

## Role

Quincestone Edge is the governed intelligence and orchestration layer between customer interaction and business action.

It is not a generic chatbot.

## Execution model

```text
Interaction
  ↓
Understand
  ↓
Structured Intent
  ↓
Qualification
  ↓
Knowledge
  ↓
Policy
  ↓
Decision
  ↓
Route
  ↓
Proposed Action
  ↓
Human Review when required
  ↓
Outcome
  ↓
Trace + Audit
```

## Governance

Each execution should be attributable to the workspace, interaction, customer where applicable, execution/trace, knowledge/policy context, decision, proposed or completed action, outcome and relevant timestamps.

Observed facts, derived intelligence, policy decisions, actions and human decisions remain separate.

## Action boundary

The current safe baseline favors understanding, qualification, recommendation, routing and recording. Actions with external or irreversible effects require explicit authorization and idempotent provider-backed execution before they can be represented as executed.

The existing deterministic Edge runtime remains the authoritative baseline until a production-grade model/provider boundary is intentionally introduced.
