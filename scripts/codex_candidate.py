"""Bound the Codex diff on both runners. Never check out candidate files to publish."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys

TRIAL = frozenset({
    "apps/shop/src/views/ShopElite.tsx",
    "apps/shop/src/shop-phase1.test.tsx",
})
SOURCE = re.compile(r"(?:apps|packages)/[\w/-]+/(?:src|test)/[\w./@()\[\]-]+\.(?:tsx?|jsx?|mjs|css)|(?:docs|tests)/[\w./-]+\.(?:md|tsx?|jsx?|mjs)", re.ASCII)
SENSITIVE = re.compile(r"credential|secret|(?:^|[./_-])(?:token|deploy|release|config|vercel|middleware|instrumentation)(?:[./_-]|$)", re.I)
CREDENTIAL = re.compile(
    rb"BEGIN [A-Z0-9 ]*PRIVATE KEY|(?:sk-|gh[pousr]_|github_pat_|sk_live_|rk_live_|sb_secret_|AKIA|xox[baprs]-)[\w-]{16,}"
    rb"|://[^\s/]+:[^\s/]+@|(?:api[_-]?key|password|access[_-]?token|secret)\s*[:=]\s*['\"][^'\"]{8,}",
    re.I,
)
LIMIT = 64000


def require(ok):
    if not ok:
        raise ValueError("candidate policy rejected")


def git(*args, data=None):
    return subprocess.run(
        ["git", "-c", "core.hooksPath=/dev/null", *args],
        input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True,
    ).stdout


def screen(data):
    require(0 < len(data) <= LIMIT and not CREDENTIAL.search(data))
    require(not re.search(rb"[\x00-\x08\x0b-\x1f\x7f]", data))
    return data.decode("utf-8")


def validate(base, scope):
    require(scope in ("trial", "standard"))
    require(git("rev-parse", "HEAD").decode().strip() == base)
    raw = git("diff", "--cached", "--raw", "-z", "--no-abbrev", "--no-renames", base, "--")
    fields = raw.split(b"\0")
    require(fields.pop() == b"" and 2 <= len(fields) <= 40 and len(fields) % 2 == 0)
    paths = set()
    for metadata, path in zip(fields[::2], fields[1::2]):
        before, after, _, oid, status = metadata.split()
        require(after == b"100644" and (before, status) in ((b":100644", b"M"), (b":000000", b"A")))
        name = path.decode("ascii")
        require((SOURCE.fullmatch(name) or name == "apps/shop/api/commerce-checkout.ts") and not SENSITIVE.search(name))
        require(all(part and not part.startswith(".") for part in name.split("/")))
        if scope == "trial":
            require(name in TRIAL and status == b"M")
        paths.add(name)
        require(int(git("cat-file", "-s", oid)) <= 512000)
        blob = git("cat-file", "blob", oid)
        require(blob.strip() and b"\0" not in blob and not CREDENTIAL.search(blob))
        blob.decode("utf-8")
    if scope == "trial":
        require(paths == TRIAL)
    git("diff", "--cached", "--check", base, "--")
    patch = git("diff", "--cached", "--no-ext-diff", "--no-textconv", "--no-renames",
                "--no-color", "--full-index", "--src-prefix=a/", "--dst-prefix=b/", base, "--")
    require(not re.search(rb"^(Binary files |GIT binary patch)", patch, re.M))
    return screen(patch)


def receive(base, scope, payload):
    require(0 < len(payload) <= 96000)
    patch = json.loads(payload)
    require(isinstance(patch, str))
    data = patch.encode("utf-8")
    screen(data)
    require(not re.search(rb"^(Binary files |GIT binary patch|literal |delta )", data, re.M))
    git("read-tree", base)
    git("apply", "--cached", "--whitespace=error", "-", data=data)
    # Canonical reconstruction rejects extra headers, omitted paths and ambiguous diffs.
    require(validate(base, scope) == patch)
    return data


if __name__ == "__main__":
    try:
        base, scope = os.environ["BASE_SHA"], os.environ["SCOPE"]
        require(re.fullmatch("[a-f0-9]{40}", base))
        if sys.argv[1:] == ["produce"]:
            git("add", "-A", "--", ".")
            value = json.dumps(validate(base, scope), ensure_ascii=True)
            require(len(value) <= 96000)
            with open(os.environ["GITHUB_OUTPUT"], "a", encoding="ascii") as output:
                print("candidate=" + value, file=output)
        else:
            require(sys.argv[1:] == ["receive"])
            checked = receive(base, scope, os.environ["CANDIDATE"])
            with (Path(os.environ["RUNNER_TEMP"]) / "candidate.patch").open("xb") as output:
                output.write(checked)
    except (ValueError, KeyError, OSError, subprocess.CalledProcessError):
        sys.exit("Candidate refused. Check base, scope, file modes, size and sensitive content.")
