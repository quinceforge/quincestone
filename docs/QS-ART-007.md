# QS-ART-007 — Solo-founder technical review

## Scope and effective date

For QS-ONE-029 only, the owner authorized implementation of a separate automated technical review for the Admin and Shop candidate and its paired logical recovery candidate. Adoption requires a recorded owner decision on the reviewed governance and verifier revisions. Until adoption, the existing independent human review requirement applies. This protocol does not relax any external, contractual, branch, environment or provider review requirement. Where a different human is mandatory, retain BLOCKED.

## Responsibilities

1. The implementer prepares the change and remediates findings. The implementer cannot issue an acceptance verdict.
2. Artemis evaluates immutable source in a separate read-only job. It checks both complete change inventories, targeted source invariants, the migration manifest and the hosted test results. Record the exact verifier revision, PR numbers, base and head revisions, run identifiers, findings and limitations. The language-model pilot stays advisory.
3. The founder inspects the evidence and limitations, including any changes to Artemis itself. The founder must personally accept the verifier and record a decision for each candidate. The founder can own the GitHub author account when the implementation was delegated. If the founder implemented the change, obtain separate human review. Never submit an approval as the author or count a machine check as a GitHub approval.

Within this scope only, once adopted, the technical review plus the founder's documented human acceptance satisfies the internal reviewer step of QS-ONE-001. A change to the verifier or this rule cannot approve itself. Verify it separately with negative controls, source inspection and explicit owner acceptance before relying on it.

## Required decision record

Record a private, attributable decision with the time, scope, verifier commit and run, both repositories and base/head pairs, evidence links, unresolved findings, disposition, external review requirements and the owner's decision for each revision. Require a fresh review on source, base, policy, verifier or evidence drift. A missing check, failed job, stale result, unresolved serious finding or missing required reviewer blocks acceptance. Keep credentials and customer records out of evidence.

A successful technical check only establishes the controls it exercised. Protected hosted application verification and any externally required approvals remain separate. A logical backup may be assessed before application promotion. It cannot authorize a migration or establish point-in-time recovery.

## Production authority

Review, merge, one backup attempt, migration and deployment are separate decisions. No automated review can authorize any of them. Require a fresh access audit, applicable reviewer controls, verified credential rotation and separate owner custody arrangements before temporary secret entry. After an authorized recovery merge verify the resulting main tree and record the exact reviewed main SHA. Require fresh explicit owner consent for one manual run. Remove temporary credentials after the attempt, verify restore and cleanup, and verify durable encrypted retention separately. Any failure stops progression.

To suspend the model, withdraw adoption and revert to the ordinary independent-review process. Keep historical evidence and invalidate pending decisions. No workflow may infer consent from a completed job.
