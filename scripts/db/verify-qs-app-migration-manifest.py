"""Check tracked migration bytes against the reviewed QS-APP-014 source inventory.
No database connection, credentials, migration execution or history repair.
"""
import hashlib
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[2]
manifest = json.loads((root / "scripts/db/qs-app-014-migration-manifest.json").read_text())
assert manifest["schema_version"] == 1
assert len(manifest["files"]) == 41, "Expected all 38 affected files and 3 QDE prerequisites"
seen = set()
for item in manifest["files"]:
    path = item["path"]
    match = re.fullmatch(r"supabase/migrations/(\d{14})_[a-zA-Z0-9_]+\.sql", path)
    if not match or match[1] in seen:
        raise SystemExit("Invalid or duplicate migration version: " + path)
    seen.add(match[1])
    raw = (root / path).read_bytes()
    actual = hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()
    if actual != item["blob"]:
        raise SystemExit("Migration blob mismatch: " + path)
print(f"Verified {len(seen)} exact migration blobs (not hosted application evidence).")
