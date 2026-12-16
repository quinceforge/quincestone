"""Offline tests; these do not certify real inference."""
import hashlib
import json
from pathlib import Path
import runpy
import subprocess
import tempfile
import unittest

m = runpy.run_path(str(Path(__file__).with_name("artemis-review.py")))

def mock_reply(**overrides):
    reply = {"model": m["MODEL"], "done": True, "done_reason": "stop", "prompt_eval_count": 100,
             "response": '{"findings":[],"limitations":["Fixture only"]}'}
    reply.update(overrides)
    return lambda path, payload: reply

class Tests(unittest.TestCase):
    def test_exact_chunk_coverage(self):
        raw = ("+α" * 15 + "\n").encode() * 300
        chunks = m["chunks_for"](raw)
        self.assertGreater(len(chunks), 1)
        self.assertEqual(b"".join(chunks), raw)
        results = m["review_all"](raw, {"a.ts"}, mock_reply())
        self.assertEqual(sum(x["bytes"] for x in results), len(raw))
        self.assertEqual([x["sha256"] for x in results], [hashlib.sha256(c).hexdigest() for c in chunks])

    def test_reject_unsafe_diff(self):
        for raw in (b"", b"x" * 4097, b"\xff", b"x\n" * 150000):
            with self.subTest(raw=raw[:20]), self.assertRaises(ValueError):
                m["chunks_for"](raw)

    def test_incomplete_wrong_model_and_injected_authority(self):
        for reply in (
            {"model": "other"}, {"done": False}, {"done_reason": "length"}, {"prompt_eval_count": 16384},
            {"response": '{"findings":[],"limitations":["test"],"acceptance":true}'},
            {"response": '{"findings":[{"severity":"high","file":"not-changed","description":"x"}],"limitations":["test"]}'},
        ):
            with self.subTest(reply=reply), self.assertRaises(ValueError):
                m["review_part"](b"+x\n", {"a.ts"}, 1, 1, mock_reply(**reply))

    def test_structured_format_and_fail_closed_metadata(self):
        def call(path, payload):
            fmt = payload["format"]
            self.assertFalse(fmt["additionalProperties"])
            self.assertEqual(fmt["required"], ["findings", "limitations"])
            self.assertEqual(fmt["properties"]["findings"]["items"]["properties"]["file"]["enum"],
                             ["a.ts"])
            self.assertEqual(payload["options"]["num_predict"], m["NUM_PREDICT"])
            return mock_reply()(path, payload)
        self.assertEqual(m["review_part"](b"+x\\n", {"a.ts"}, 1, 1, call)["findings"], [])
        with self.assertRaisesRegex(ValueError, "stop_reason"):
            m["review_part"](b"+x\\n", {"a.ts"}, 1, 1, mock_reply(done_reason="length"))
        with self.assertRaisesRegex(ValueError, "prompt_budget"):
            m["review_part"](b"+x\\n", {"a.ts"}, 1, 1,
                             mock_reply(prompt_eval_count=m["NUM_CTX"] - m["NUM_PREDICT"]))

    def test_exact_git_source_and_binary_rejection(self):
        with tempfile.TemporaryDirectory() as tmp:
            def git(*args):
                return subprocess.check_output(["git", *args], cwd=tmp).decode().strip()
            git("init", "-q")
            git("config", "user.email", "test@example.invalid")
            git("config", "user.name", "Test")
            p = Path(tmp) / "auth.ts"
            p.write_text("deny\n")
            git("add", ".")
            git("commit", "-qm", "base")
            base = git("rev-parse", "HEAD")
            p.write_text("allow\n")
            git("commit", "-qam", "change")
            source = git("rev-parse", "HEAD")
            merge, paths, raw = m["source_diff"](source, base, tmp)
            self.assertEqual(merge, base)
            self.assertEqual(paths, {"auth.ts"})
            self.assertIn(b"+allow", raw)
            with self.assertRaises(ValueError):
                m["source_diff"](base, source, tmp)
            (Path(tmp) / "binary.dat").write_bytes(b"\x00\x01")
            git("add", ".")
            git("commit", "-qm", "binary")
            with self.assertRaises(ValueError):
                m["source_diff"](git("rev-parse", "HEAD"), base, tmp)

    def test_model_blobs_and_manifest_hash(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "blobs").mkdir()
            descriptors = []
            for data in (b"model", b"config"):
                sha = hashlib.sha256(data).hexdigest()
                (root / "blobs" / ("sha256-" + sha)).write_bytes(data)
                descriptors.append({"digest": "sha256:" + sha, "size": len(data)})
            manifest = root / "manifest.json"
            manifest.write_text(json.dumps({"schemaVersion": 2, "config": descriptors[1], "layers": [descriptors[0]]}))
            expected = hashlib.sha256(manifest.read_bytes()).hexdigest()
            self.assertTrue(m["manifest_info"](manifest, expected, root)["verified_local_blobs"])
            with self.assertRaises(ValueError):
                m["manifest_info"](manifest, "0" * 64, root)
            (root / "blobs" / descriptors[0]["digest"].replace(":", "-")).write_bytes(b"alter")
            with self.assertRaises(ValueError):
                m["manifest_info"](manifest, expected, root)

    def test_active_v2_manifest_not_legacy_downgrade_anchor(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            blobs = root / "blobs"
            blobs.mkdir()
            descriptors = []
            for data in (b"model", b"config"):
                sha = hashlib.sha256(data).hexdigest()
                (blobs / ("sha256-" + sha)).write_bytes(data)
                descriptors.append({"digest": "sha256:" + sha, "size": len(data)})
            raw = json.dumps({"schemaVersion": 2, "config": descriptors[1], "layers": [descriptors[0]]}).encode()
            expected = hashlib.sha256(raw).hexdigest()
            blob = blobs / ("sha256-" + expected)
            blob.write_bytes(raw)
            active = root / "manifests-v2/ollama.com/library/qwen2.5-coder/1.5b"
            active.parent.mkdir(parents=True)
            legacy = root / "manifests/registry.ollama.ai/library/qwen2.5-coder/1.5b"
            legacy.parent.mkdir(parents=True)
            legacy.write_bytes(b"unapproved downgrade anchor")
            with self.assertRaises(OSError):
                m["installed_manifest_info"](root, expected)
            active.symlink_to(blob)
            evidence = m["installed_manifest_info"](root, expected)
            self.assertEqual(evidence["storage"], "manifests-v2")
            self.assertEqual(evidence["canonical_manifest_blob_sha256"], expected)
            self.assertTrue(evidence["verified_local_blobs"])
            active.unlink()
            active.write_bytes(raw)
            self.assertTrue(m["installed_manifest_info"](root, expected)["verified_local_blobs"])
            active.unlink()
            active.symlink_to(legacy)
            with self.assertRaises(ValueError):
                m["installed_manifest_info"](root, expected)
            active.unlink()
            active.symlink_to(blob)
            blob.write_bytes(raw + b" ")
            with self.assertRaises(ValueError):
                m["installed_manifest_info"](root, expected)
            blob.write_bytes(raw)
            (blobs / descriptors[0]["digest"].replace(":", "-")).write_bytes(b"alter")
            with self.assertRaises(ValueError):
                m["installed_manifest_info"](root, expected)

if __name__ == "__main__":
    unittest.main()
