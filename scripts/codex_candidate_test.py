"""Offline regression tests using a temporary Git repository and synthetic inputs."""
import json
import os
from pathlib import Path
import runpy
import subprocess
import tempfile
import unittest

policy = runpy.run_path(str(Path(__file__).with_name("codex_candidate.py")))
git = policy["git"]
receive = policy["receive"]
validate = policy["validate"]
view, test = sorted(map(Path, policy["TRIAL"]), reverse=True)


class CandidateTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.addCleanup(os.chdir, Path.cwd())
        os.chdir(temp.name)
        git("init", "-q")
        view.parent.mkdir(parents=True)
        for path in (view, test):
            path.write_text("before\n")
        git("add", ".")
        git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base")
        self.base = git("rev-parse", "HEAD").decode().strip()
        for path in (view, test):
            path.write_text("after — updated\n")
        git("add", ".")

    def round_trip(self, scope="trial"):
        payload = json.dumps(validate(self.base, scope))
        tree = git("write-tree")
        git("reset", "--hard", "-q", "HEAD")
        receive(self.base, scope, payload)
        self.assertEqual(tree, git("write-tree"))
        self.assertEqual(view.read_text(), "before\n")
        return payload

    def rejected(self, scope="trial"):
        # Feed the receiver independently of the producer's checks.
        patch = git("diff", "--cached", "--no-renames", "--full-index", "--binary").decode()
        with self.assertRaises((ValueError, subprocess.CalledProcessError)):
            receive(self.base, scope, json.dumps(patch))

    def test_exact_trial(self):
        self.round_trip()

    def test_missing_tests(self):
        git("restore", "--staged", str(test))
        self.rejected()

    def test_unrelated_source(self):
        other = Path("apps/admin/src/component.tsx")
        other.parent.mkdir(parents=True)
        other.write_text("example\n")
        git("add", ".")
        self.rejected()

    def test_protected_files(self):
        for path in ("apps/shop/vercel.json", "apps/shop/src/.env.ts", ".github/workflows/job.yml",
                     "apps/shop/src/next.config.ts", "supabase/migrations/example.sql", "docs/.private.md"):
            with self.subTest(path=path):
                git("read-tree", self.base)
                target = Path(path)
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text("example\n")
                git("add", path)
                self.rejected("standard")

    def test_checkout_api_scope(self):
        checkout = Path("apps/shop/api/commerce-checkout.ts")
        checkout.parent.mkdir(parents=True, exist_ok=True)
        checkout.write_text("safe checkout boundary\\n")
        git("add", ".")
        self.round_trip("standard")

    def test_unrelated_api_rejected(self):
        other = Path("apps/shop/api/unsafe-endpoint.ts")
        other.parent.mkdir(parents=True, exist_ok=True)
        other.write_text("unreviewed endpoint\\n")
        git("add", ".")
        self.rejected("standard")

    def test_standard_source(self):
        self.round_trip("standard")

    def test_rename(self):
        git("mv", str(view), str(view.with_name("Other.tsx")))
        self.rejected("standard")

    def test_deletion(self):
        git("rm", "-qf", str(view))
        self.rejected("standard")

    def test_symlink(self):
        view.unlink()
        view.symlink_to("example")
        git("add", str(view))
        self.rejected()

    def test_executable(self):
        git("update-index", "--chmod=+x", str(view))
        self.rejected()

    def test_gitlink(self):
        git("update-index", "--cacheinfo", "160000", self.base, str(view))
        self.rejected()

    def test_credentials_binary_and_size(self):
        with self.assertRaises(UnicodeDecodeError):
            policy["screen"](b"\xff")
        for value in (b"sk-" + b"x" * 24, b"+ghp_" + b"x" * 30, b"before\x00after",
                      b"X" * 65000, b""):
            with self.subTest(length=len(value)):
                view.write_bytes(value + b"\n")
                git("add", ".")
                self.rejected()

    def test_wrong_base_or_ambiguous_input(self):
        payload = self.round_trip()
        with self.assertRaises(ValueError):
            validate("0" * 40, "trial")
        for data in ("", "null", json.dumps("unrelated\n" + json.loads(payload))):
            with self.assertRaises((ValueError, subprocess.CalledProcessError)):
                receive(self.base, "trial", data)


if __name__ == "__main__":
    unittest.main()
