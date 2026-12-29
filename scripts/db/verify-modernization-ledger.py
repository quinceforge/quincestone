"""Verify the read-only hosted ledger diagnostic against tracked SQL bytes.

This is an offline source check. It does not connect to a database, alter
migration history, or authorize a release. The fixed inventory is the eleven
QS-MODERNIZATION 009 migration candidates, not the entire repository.
"""
from hashlib import sha256
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[2]
LEDGER = ROOT / "scripts/db/hosted-modernization-migration-ledger.sql"
MIGRATIONS = ROOT / "supabase/migrations"
SCOPE = frozenset({
    "20261206150000", "20261207020000", "20261207020100",
    "20261219121751", "20261219130748", "20261220003700",
    "20261220024500", "20261220030522", "20261220060031",
    "20261221013942", "20261226154308",
})
ROW = re.compile(
    r"^\s*\('(\d{14})','([a-z0-9_]+)',"
    r"(?:(?:'(\d{14})','([a-z0-9_]+)')|null,null),"
    r"'([0-9a-f]{64})'\),?\s*$",
    re.MULTILINE,
)


def verify_ledger(source, read_migration):
    rows = ROW.findall(source)
    versions = [row[0] for row in rows]
    if len(versions) != len(SCOPE) or set(versions) != SCOPE:
        raise ValueError("migration scope missing, duplicated or unexpected")
    aliases = [row[2] for row in rows if row[2]]
    if len(set(aliases)) != len(aliases) or set(aliases) & SCOPE:
        raise ValueError("historical alias overlaps or is duplicated")
    for version, name, _, _, digest in rows:
        path = f"{version}_{name}.sql"
        if sha256(read_migration(path)).hexdigest() != digest:
            raise ValueError(f"ledger SHA-256 mismatch: {path}")
    return len(rows)


class LedgerEvidenceTests(unittest.TestCase):
    def setUp(self):
        self.source = LEDGER.read_text(encoding="utf-8")
        self.read = lambda name: (MIGRATIONS / name).read_bytes()

    def test_current_source_bytes(self):
        self.assertEqual(verify_ledger(self.source, self.read), 11)

    def test_modified_migration_rejected(self):
        with self.assertRaisesRegex(ValueError, "SHA-256 mismatch"):
            verify_ledger(self.source, lambda name: self.read(name) + b"\n")

    def test_missing_row_rejected(self):
        first = ROW.search(self.source)
        self.assertIsNotNone(first)
        with self.assertRaisesRegex(ValueError, "scope"):
            verify_ledger(self.source[:first.start()] + self.source[first.end():], self.read)

    def test_duplicate_row_rejected(self):
        first = ROW.search(self.source)
        self.assertIsNotNone(first)
        with self.assertRaisesRegex(ValueError, "scope"):
            verify_ledger(self.source + "\n" + first.group(0) + "\n", self.read)

    def test_stale_hash_rejected(self):
        first = ROW.search(self.source)
        self.assertIsNotNone(first)
        corrupted = self.source.replace(first.group(5), "0" * 64, 1)
        with self.assertRaisesRegex(ValueError, "SHA-256 mismatch"):
            verify_ledger(corrupted, self.read)

    def test_missing_file_rejected(self):
        def missing(_):
            raise FileNotFoundError("missing migration")
        with self.assertRaises(FileNotFoundError):
            verify_ledger(self.source, missing)


if __name__ == "__main__":
    unittest.main(verbosity=2)
