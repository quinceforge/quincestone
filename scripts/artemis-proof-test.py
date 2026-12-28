"""Offline negative tests for the deterministic CI proof gate."""
import runpy
from pathlib import Path
import unittest

m = runpy.run_path(str(Path(__file__).with_name("artemis-proof.py")))
H, B, M = "a"*40, "b"*40, "c"*40

def run(head=H, base=B, pr=204, conclusion="success", number=2):
    return {"id": number + 100, "run_number": number, "run_attempt": 1, "head_sha": head,
            "event": "pull_request", "status": "completed", "conclusion": conclusion,
            "pull_requests": [{"number": pr, "head": {"sha": head}, "base": {"sha": base}}]}

def artifact(name="artemis-semgrep-"+M, head=H, rid=102):
    return {"id": 500, "name": name, "expired": False, "digest": "sha256:"+"d"*64,
            "size_in_bytes": 123, "workflow_run": {"head_sha": head, "id": rid}}

class Tests(unittest.TestCase):
    def test_authoritative_scope(self):
        self.assertEqual(set(m["requirements"](["README.md"])), {"quality.yml", "artemis-security.yml"})
        self.assertIn("controlled-width.yml", m["requirements"](["apps/app/src/page.tsx"]))
        self.assertIn("artemis-ai.yml", m["requirements"](["scripts/artemis-proof.py"]))
        self.assertIn("artemis-ai.yml", m["requirements"](["scripts/artemis-review-pr-agent-fixture.py"]))
        self.assertNotIn("artemis-ai.yml", m["requirements"](["scripts/unrelated.py"]))

    def test_exact_latest_run(self):
        good = run()
        self.assertEqual(m["select_run"]([run(head=M), run(base=M), run(pr=1), run(number=1), good], H, B, 204), good)
        self.assertIsNone(m["select_run"]([run(head=M), run(pr=1), run(base=M)], H, B, 204))
        latest = run(conclusion="failure", number=3)
        self.assertEqual(m["select_run"]([good, latest], H, B, 204), latest)

    def test_job_failures(self):
        good = {"name": "quality", "id": 123, "run_id": 102, "run_attempt": 1, "status": "completed", "conclusion": "success"}
        m["check_jobs"]([good], ["quality"], 102, 1)
        for bad in ([], [{**good, "conclusion": "skipped"}], [{**good, "conclusion": "failure"}], [good, good], [{**good, "run_attempt": 2}]):
            with self.assertRaises(ValueError):
                m["check_jobs"](bad, ["quality"], 102, 1)

    def test_artifact_binding(self):
        good = artifact()
        self.assertEqual(m["check_artifacts"]([good], [good["name"]], H, 102)[0]["id"], 500)
        for bad in ([], [artifact(head=M)], [artifact(rid=0)], [{**good, "digest": None}],
                    [{**good, "expired": True}], [good, good]):
            with self.assertRaises(ValueError):
                m["check_artifacts"](bad, [good["name"]], H, 102)

    def test_aggregate_failure_cannot_be_waived(self):
        gates = {"quality.yml": {"jobs": ["quality"], "artifacts": []}}
        def get(endpoint):
            if "/workflows/" in endpoint:
                return {"workflow_runs": [run(conclusion="failure")]}
            raise AssertionError("Unexpected API call")
        with self.assertRaisesRegex(ValueError, "concluded failure"):
            m["collect"](get, gates, H, B, M, 204, max_wait=0, interval=0)
        with self.assertRaises(TimeoutError):
            m["collect"](lambda _: {"workflow_runs": []}, gates, H, B, M, 204, max_wait=0, interval=0)

    def test_aggregate_success_and_metadata(self):
        gates = {"artemis-security.yml": {"jobs": ["codeql", "semgrep"], "artifacts": ["semgrep"]}}
        def get(endpoint):
            if "/workflows/" in endpoint:
                return {"workflow_runs": [run()]}
            if "/jobs?" in endpoint:
                return {"jobs": [{"name": name, "id": i+1000, "run_id": 102, "run_attempt": 1, "status": "completed", "conclusion": "success"}
                                 for i, name in enumerate(("codeql", "semgrep"))]}
            if "/artifacts?" in endpoint:
                return {"artifacts": [artifact()]}
            raise AssertionError(endpoint)
        result = m["collect"](get, gates, H, B, M, 204, max_wait=0, interval=0)
        self.assertEqual(result["artemis-security.yml"]["artifact_metadata"][0]["id"], 500)

    def test_stale_success_not_retained(self):
        gates = {"quality.yml": {"jobs": ["quality"], "artifacts": []},
                 "controlled-width.yml": {"jobs": ["rendered-browser"], "artifacts": []}}
        quality_calls = 0
        def get(endpoint):
            nonlocal quality_calls
            if "/workflows/quality.yml/" in endpoint:
                quality_calls += 1
                return {"workflow_runs": [run(conclusion="success" if quality_calls == 1 else "failure")]}
            if "/workflows/controlled-width.yml/" in endpoint:
                return {"workflow_runs": [run() if quality_calls > 1 else {**run(), "status": "in_progress"}]}
            if "/jobs?" in endpoint:
                return {"jobs": [{"name": "quality", "id": 1, "run_id": 102, "run_attempt": 1,
                                 "status": "completed", "conclusion": "success"}]}
            raise AssertionError(endpoint)
        with self.assertRaisesRegex(ValueError, "concluded failure"):
            m["collect"](get, gates, H, B, M, 204, max_wait=1, interval=0)

    def test_final_snapshot_rechecks_rerun(self):
        gates = {"quality.yml": {"jobs": ["quality"], "artifacts": []}}
        calls = 0
        def get(endpoint):
            nonlocal calls
            if "/workflows/" in endpoint:
                calls += 1
                return {"workflow_runs": [run() if calls == 1 else {**run(), "run_attempt": 2, "conclusion": "failure"}]}
            return {"jobs": [{"name": "quality", "id": 1, "run_id": 102, "run_attempt": 1,
                             "status": "completed", "conclusion": "success"}]}
        with self.assertRaisesRegex(ValueError, "concluded failure"):
            m["collect"](get, gates, H, B, M, 204, max_wait=1, interval=0)

if __name__ == "__main__":
    unittest.main()
