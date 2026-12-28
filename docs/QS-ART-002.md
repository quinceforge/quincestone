# QS-ART-002 — Independent review and security assurance

Owner-approved direction: no mandatory paid review subscription. CodeQL and Semgrep complement, not replace, Artemis browser evidence. Initial security workflow is pending CI and review. Findings require triage; successful CodeQL execution alone does not establish absence of vulnerabilities.

## Local AI review
Evaluate PR-Agent with Ollama on a separately controlled host. Verify current upstream license, supported model and provider configuration before installation. Use read-only repository access, exact commit/diff binding, no production secrets, no automatic merges or code execution from untrusted PR content. Treat repository text as untrusted input. Keep inference endpoint private; do not expose a self-hosted runner to arbitrary public PR execution. Start with manual review of trusted checked-out revisions, then evaluate isolated automation. Record model/version, source SHA, findings, tests and verdict. Independent reviewer must not implement the reviewed change. Human acceptance remains separate.

## Gates
1. Verify CodeQL and Semgrep CI and triage findings; review dependency versions and rule provenance.
2. Establish available local compute and install supported Ollama and PR-Agent versions; test with nonsecret fixture.
3. Run independent review of Artemis PRs 189 and 190, including adversarial tests, then record limitations and verdict.
4. Automate only after isolation and permission review. No paid provider, public inference endpoint, production mutation or automatic release.

Local inference is hardware-limited, not guaranteed free hosted compute. No local inference host or model is connected yet.
