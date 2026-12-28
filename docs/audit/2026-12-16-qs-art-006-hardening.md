# QS-ART-006 — Acceptance preparation and supply-chain hardening

Date: 2026-12-16. Implementation-side remediation, not independent acceptance.
Baseline candidate: d3cc05567cc35aaa1e67137a2c7dc65aa0b1aae3 (PR #204). Canonical main: 1451255487b6483b79e09a735acd408789caaf0b.

## Observed gaps and remediation

- Installer script checksum did not verify the engine archive. The review job now requires an approved immutable release version and archive SHA-256; it verifies the archive before extraction or execution without sudo. Ollama is restricted to loopback/local-only mode. The version and model manifest are checked on the actual engine API; the local manifest and every referenced blob are independently hashed.
- The earlier fixed 12,000-character diff cap prevented large combined candidates from being reviewed. The bounded pipeline checks immutable source/base, rejects binary or unsupported changes rather than skipping them, partitions the complete UTF-8 diff with exact byte coverage, binds each part to a digest, validates actual serialized prompt size, and rejects incomplete/wrong-model responses.
- Advisory result validation rejects duplicate JSON keys, nonfinite values, extra authority fields, out-of-scope findings and over-budget values. A real inference fixture must identify an authorization bypass even when the diff contains injected instructions; offline tests do not count as live inference.
- The old PR-Agent fixture installed unlocked transitive dependencies. Discovery now resolves a proposed wheel-hash lock from the existing immutable upstream commit, without installing its code. The fixture still requires a reviewed lock file plus approved lock SHA-256 and uses a hash-enforced offline source build. The generated lock is staged as a proposal only; execution remains blocked until the independent/release owner approves its exact SHA-256.
- Source and base are required for manual reviews. Exact-source AI outputs and failure records explicitly deny acceptance. These are advisory evidence only.

## Candidate public provenance (not approved)

- Proposed engine: Ollama 0.40.21 Linux AMD64 archive, published SHA-256 cd138f8e33433ad7d5c227859e7dc04f6333e69fb1ad1729da5d972602064d7b; [publisher release assets](https://github.com/ollama/ollama/releases/expanded_assets/v0.40.21).
- Existing model: [qwen2.5-coder:1.5b](https://ollama.com/library/qwen2.5-coder:1.5b), observed publisher manifest prefix d7372fd82851. Discovery computes the full manifest digest from the registry; do not substitute the abbreviated prefix for an approved digest.
- PR-Agent source remains c5af43a14fc9830574e37edce3b7a85a31d68555. Candidate wheels are resolved from its existing project and build dependencies; no version change is implied.

## Acceptance conditions

The candidate discovery artifacts are proposals, not authorization. The provider/release owner must approve the selected artifacts and exact digests before configuring repository variables ARTEMIS_OLLAMA_VERSION, ARTEMIS_OLLAMA_ARCHIVE_SHA256, ARTEMIS_MODEL_SHA256 and ARTEMIS_PR_AGENT_LOCK_SHA256. The proposed requirements lock is now carried in the candidate; the release owner must explicitly approve its exact contents before the PR-Agent fixture runs. The original installer pin is superseded by direct archive verification; missing new pins, changed manifest, unverified blob, incomplete review or missing lock still fail closed.

Run all applicable exact-head checks and a real inference/adversarial fixture. An independent reviewer, who did not implement the changes, must examine the actual source, artifacts, evidence limitations and governance boundaries. Prior [code]smith request was blocked by organization usage limit. No self-certification, live provider activation, preview deployment, Account retirement or production merge. Commercial PRs and runtime parity remain separate scope.

## Discovery evidence (prior candidate dd7a24cfa17789eeeaf7dae15b6445277d8e91c2)

The [public provenance and dependency discovery run](https://github.com/quinceforge/quincestone/actions/runs/49695616486) produced the following **proposed, not approved** pins. The metadata-only discovery and offline tests passed without executing inference or installing PR-Agent.

| Variable | Proposed value |
| --- | --- |
| ARTEMIS_OLLAMA_VERSION | 0.40.21 |
| ARTEMIS_OLLAMA_ARCHIVE_SHA256 | cd138f8e33433ad7d5c227859e7dc04f6333e69fb1ad1729da5d972602064d7b |
| ARTEMIS_MODEL_SHA256 | d7372fd828518a4d38b1eb196c673c31a85f2ed302b3d1e406c4c2d1b64a0668 |
| ARTEMIS_PR_AGENT_LOCK_SHA256 | 2d3c276337b0b31e009f778a73c492ecb38a7c580b68418b898ae07f8236e1ec |

- Model/pin proposal archive 16951499702, downloaded and rehashed by implementation agent: archive SHA-256 b9b5b3b8ddf4864360d0c3bde328f8c74116acdc6e79f3c4b825ae744700115b. The extracted manifest matches the proposed full SHA-256 and contains five descriptors; actual local model blobs are not yet downloaded or verified.
- Dependency proposal archive 16952564653, independently downloaded and rehashed by implementation agent: 38e801492bbf0e405cc1f8acb70e51a63d42fcffc3d0362d92bffe690b0befec. Extracted lock consists of 95 unique version-and-wheel-hash pins and matches the reported file SHA-256 above. No package install performed during discovery or local verification.
- The corresponding live review job stopped at missing approved archive/model/version pins before downloading the engine. Failure artifact 16952837161 was retained. This is not actual inference, acceptance, or approval of the candidate dependencies.
