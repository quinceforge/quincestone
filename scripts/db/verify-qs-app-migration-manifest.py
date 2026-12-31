"""Verify reviewed migration bytes with SHA-256; Git blob IDs are source provenance.
No database connection, credentials, migration execution or history repair.
"""
import hashlib
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[2]
manifest = json.loads((root / "scripts/db/qs-app-014-migration-manifest.json").read_text())
if manifest.get("schema_version") != 2 or len(manifest.get("files", [])) != 41:
    raise SystemExit("Expected schema v2 and all 38 affected files plus 3 QDE prerequisites")
seen = set()
for item in manifest["files"]:
    path = item["path"]
    match = re.fullmatch(r"supabase/migrations/(\d{14})_[a-zA-Z0-9_]+\.sql", path)
    if not match or match[1] in seen:
        raise SystemExit("Invalid or duplicate migration version: " + path)
    if not re.fullmatch(r"[a-f0-9]{40}", item.get("blob", "")) or not re.fullmatch(
        r"[a-f0-9]{64}", item.get("sha256", "")
    ):
        raise SystemExit("Invalid migration provenance or SHA-256: " + path)
    seen.add(match[1])
    actual = hashlib.sha256((root / path).read_bytes()).hexdigest()
    if actual != item["sha256"]:
        raise SystemExit("Migration byte mismatch: " + path)
print(f"Verified {len(seen)} exact migration byte digests (not hosted application evidence).")
