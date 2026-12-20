"""Artemis deterministic CI proof: exact PR evidence, never release approval."""
import fnmatch
import json
import os
from pathlib import Path
import re
import subprocess
import time
import urllib.parse
import urllib.request

SHA = re.compile(r"[0-9a-f]{40}")
DIGEST = re.compile(r"sha256:[0-9a-f]{64}")
BROWSER_PATHS = ("apps/web/**", "apps/app/**", "packages/**", "package.json",
                 "pnpm-lock.yaml", "pnpm-workspace.yaml", "turbo.json",
                 "scripts/certify-render.mjs", "scripts/artemis-evidence.mjs",
                 ".github/workflows/controlled-width.yml")
AI_PATHS = (".github/workflows/artemis-ai.yml", "scripts/artemis-review*.py",
            "scripts/artemis-pr-agent-requirements.txt", ".github/workflows/artemis-proof.yml",
            "scripts/artemis-proof*.py")

def requirements(paths):
    gates = {"quality.yml": {"jobs": ["quality"], "artifacts": []},
             "artemis-security.yml": {"jobs": ["codeql", "semgrep"], "artifacts": ["semgrep"]}}
    if any(fnmatch.fnmatchcase(p, g) for p in paths for g in BROWSER_PATHS):
        gates["controlled-width.yml"] = {"jobs": ["rendered-browser"], "artifacts": ["browser"]}
    if any(fnmatch.fnmatchcase(p, g) for p in paths for g in AI_PATHS):
        gates["artemis-ai.yml"] = {"jobs": ["offline", "discover", "pr_agent_lock", "review"],
                                   "artifacts": ["ai", "pins", "lock"]}
    return gates

def immutable_paths(base, head):
    if not SHA.fullmatch(base) or not SHA.fullmatch(head):
        raise ValueError("Expected immutable base and head")
    if subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip() != head:
        raise ValueError("Checked-out head differs from candidate")
    merge_base = subprocess.check_output(["git", "merge-base", base, head], text=True).strip()
    raw = subprocess.check_output(["git", "diff", "--no-renames", "--name-only", "-z", merge_base, head, "--"])
    return sorted(set(x.decode("utf-8", "strict") for x in raw.split(b"\0") if x))

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ValueError("Unexpected GitHub API redirect")

def api(repo, token, endpoint):
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo):
        raise ValueError("Unexpected repository")
    req = urllib.request.Request("https://api.github.com/repos/" + repo + endpoint,
        headers={"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
                 "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "quincestone-artemis-proof"})
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    with opener.open(req, timeout=30) as response:
        raw = response.read(4 * 1024 * 1024 + 1)
    if len(raw) > 4 * 1024 * 1024:
        raise ValueError("Oversized GitHub API response")
    return json.loads(raw)

def select_run(runs, head, base, pr):
    matching = []
    for run in runs:
        if run.get("head_sha") != head or run.get("event") != "pull_request":
            continue
        if not any(p.get("number") == pr and p.get("head", {}).get("sha") == head
                   and p.get("base", {}).get("sha") == base for p in run.get("pull_requests", [])):
            continue
        matching.append(run)
    return max(matching, key=lambda r: (r["run_number"], r["id"]), default=None)

def check_jobs(jobs, expected, run_id, attempt):
    verified = []
    for name in expected:
        found = [job for job in jobs if job.get("name") == name]
        if (len(found) != 1 or found[0].get("status") != "completed" or found[0].get("conclusion") != "success"
                or found[0].get("run_id") != run_id or found[0].get("run_attempt") != attempt):
            raise ValueError("Missing or non-successful required job in current attempt: " + name)
        verified.append({"name": name, "id": found[0]["id"], "run_attempt": attempt})
    return verified

def check_artifacts(artifacts, expected, head, run_id):
    verified = []
    for name in expected:
        found = [a for a in artifacts if a.get("name") == name and not a.get("expired")]
        if len(found) != 1:
            raise ValueError("Missing or ambiguous exact evidence: " + name)
        a = found[0]
        if (not DIGEST.fullmatch(a.get("digest") or "") or a.get("size_in_bytes", 0) <= 0
                or a.get("workflow_run", {}).get("head_sha") != head
                or a.get("workflow_run", {}).get("id") != run_id):
            raise ValueError("Unbound evidence metadata: " + name)
        verified.append({"name": name, "id": a["id"], "digest": a["digest"], "size": a["size_in_bytes"]})
    return verified

def collect(get, gates, head, base, merge, pr, max_wait=2700, interval=20):
    names = {"semgrep": "artemis-semgrep-" + merge, "browser": "controlled-width-" + head,
             "ai": "artemis-ai-review-" + head, "pins": "artemis-proposed-pins-" + head,
             "lock": "artemis-pr-agent-proposed-lock"}
    deadline = time.monotonic() + max_wait
    def latest(workflow):
        path = "/actions/workflows/" + urllib.parse.quote(workflow, safe="") + "/runs"
        response = get(path + "?" + urllib.parse.urlencode({"head_sha": head, "event": "pull_request", "per_page": 100}))
        return select_run(response["workflow_runs"], head, base, pr)

    while True:
        records = {}
        for workflow, gate in gates.items():
            run = latest(workflow)
            if run is None or run.get("status") != "completed":
                continue
            if run.get("conclusion") != "success":
                raise ValueError(f"Required workflow {workflow} concluded {run.get('conclusion')}")
            rid = run["id"]
            attempt = run["run_attempt"]
            jobs = get(f"/actions/runs/{rid}/attempts/{attempt}/jobs?per_page=100")["jobs"]
            verified_jobs = check_jobs(jobs, gate["jobs"], rid, attempt)
            artifacts = []
            if gate["artifacts"]:
                data = get(f"/actions/runs/{rid}/artifacts?per_page=100")["artifacts"]
                artifacts = check_artifacts(data, [names[key] for key in gate["artifacts"]], head, rid)
            records[workflow] = {"run_id": rid, "run_attempt": run["run_attempt"],
                                  "jobs": verified_jobs, "artifact_metadata": artifacts}
            print(f"Verified completed exact-source evidence: {workflow} run {rid}", flush=True)
        if len(records) == len(gates):
            # Confirm that no newer run or rerun changed the completed snapshot.
            fresh = {workflow: latest(workflow) for workflow in gates}
            if all(run is not None and run.get("status") == "completed"
                   and run.get("conclusion") == "success"
                   and (run["id"], run["run_attempt"]) ==
                       (records[workflow]["run_id"], records[workflow]["run_attempt"])
                   for workflow, run in fresh.items()):
                return records
        if time.monotonic() >= deadline:
            raise TimeoutError("Missing completed exact-source gates: " + ", ".join(sorted(set(gates) - records.keys())))
        time.sleep(interval)

def main():
    repo, token = os.environ["GITHUB_REPOSITORY"], os.environ["PROOF_TOKEN"]
    head, base, merge = (os.environ[key] for key in ("PROOF_HEAD", "PROOF_BASE", "GITHUB_SHA"))
    pr = int(os.environ["PROOF_PR"])
    if not all(SHA.fullmatch(x) for x in (head, base, merge)) or pr <= 0:
        raise ValueError("Invalid immutable PR identity")
    paths = immutable_paths(base, head)
    gates = requirements(paths)
    record = {"source": head, "base": base, "merge": merge, "pull_request": pr,
              "status": "BLOCKED", "acceptance": False, "scope": "CI evidence metadata only; independent review required",
              "changed_paths": paths, "required_workflows": list(gates)}
    out = Path(os.environ["RUNNER_TEMP"], "artemis-proof.json")
    try:
        record["workflows"] = collect(lambda endpoint: api(repo, token, endpoint), gates, head, base, merge, pr)
        record["status"] = "VERIFIED"
    finally:
        out.write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")

if __name__ == "__main__":
    main()
