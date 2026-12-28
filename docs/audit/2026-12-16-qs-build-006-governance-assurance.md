# QS-BUILD-006.7–10 — Governance and assurance integration

Date: 2026-12-16. Implementation-side integration record, not independent acceptance.

## Immutable baseline

- Canonical main: `1451255487b6483b79e09a735acd408789caaf0b` (merged PR #202 at `1451255487b6483b79e09a735acd408789caaf0b`).
- Approved brand interlock PR #201 merged at `8406061cb3a220a3ea3887b5ec3b3f772ac7a604`. Comparison with canonical main shows only the 13 API/evidence integration paths changed since that merge; brand files preserved. Prior exact-head quality, security and controlled-width checks passed (49362546175, 49362546285, 49362546079). This is source evidence, not a production-domain visual certification.
- PR #202 exact-head quality, security and controlled-width passed (49370723858, 49370723801, 49370723908). Canonical main's push quality/security passed (49693065307, 49693065608); browser run 49693065384 was in progress when inspected.

## Candidate scope

- 07: Integrate institutional charter reconciliation (#196 `518831519257a84e219df96e9bf61464996124d9`), identity and access governance (#197 `4afccbbb3db701108b05bef98c8a648be30fe3b4`) and the two historical readiness/handoff snapshots (#199 `666be1369993b555d204f77f4a5f11402c3b1cf6`). Baseline blobs for all four modified paths matched; historical snapshots are preserved as dated evidence, not current verdicts.
- 08: Preserve already merged owner-approved interlock across Corporate, Shop, App, Account compatibility, Admin and Deals without another asset migration.
- 09: Integrate the advisory AI review pilot (#195 `bb06f9923e40958e8a6d527e48ae42263ae9db0a`), including exact-source diff, provenance and structured finding validation. Missing approved installer/model digest or version must block inference. Installer digest and reported engine version do not independently establish the downloaded executable's digest; dependency locking and live adversarial evaluation remain outstanding.
- 10: Run all applicable exact-head checks on the new draft candidate, examine artifacts and request independent evidence review. No automated or implementation-side check grants acceptance.

## Independent acceptance gates

| Gate | Required evidence |
| --- | --- |
| Source | Immutable candidate SHA, current main, preserved source branches and reviewed complete diff |
| Quality/security/browser | Completed exact-head runs, browser evidence manifest and independent artifact hash verification |
| Identity | Personal privacy; server-authoritative workspace membership, role and resource access; access revocation; legacy Account journey parity and rollback |
| Brand | Six-surface preview with approved assets, routes, accessibility and metadata; separate exact-artifact release inspection |
| AI | Approved installer, binary and model provenance; reproducible dependencies; actual bounded inference and adversarial cases; explicit limitations; advisory-only result |
| Commerce | Independently reconciled financial architecture, Admin publishing, Shop/checkout reconciliation, and gated agentic scope; approved isolated nonproduction evidence |

Financial architecture #185, Admin-to-Shop #186, agentic commerce #187, and App runtime PR #203 remain separate open work; this candidate does not integrate or certify them. No production deployment, financial activation, Account retirement, or main merge is authorized or asserted. Independent reviewer must record identity, source SHA, environment, evidence, findings, limitations and explicit verdict. Overall acceptance remains BLOCKED until the remaining gates are satisfied.
