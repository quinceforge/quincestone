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

BUNDLE_PATHS = (
    "20260913040151_action_execution_substrate.sql",
    "20260913040222_harden_action_execution_event_authorization.sql",
    "20261220024500_governed_human_review_decision.sql",
)
BUNDLE_DIGEST = re.compile(r"bundle_expected as \(\s*select '([0-9a-f]{64})'::text as digest\s*\)")
CORPORATE_ARCHIVE = ROOT / "docs/reference-engineering/recovered-dev-only/20261220122136_qs_edge_005_dev_invited_discovery_intake.sql.txt"
CORPORATE_ARCHIVE_DIGEST = re.compile(
    r"corporate_archive_expected as \(\s*select '([0-9a-f]{64})'::text as digest\s*\)"
)
EXPECTED_ALIASES = {
    "20261206150000": ("20261220030258", "revoke_unused_api_role_table_privileges"),
    "20261207020000": ("20261220025547", "edge_intake_processing_state"),
    "20261207020100": ("20261220030212", "edge_installation_rate_limits"),
    "20261220003700": ("20261220030335", "edge_atomic_customer_intake"),
    "20261220024500": ("20261220030452", "qs_governed_human_review_with_action_substrate"),
    "20261226154308": ("20261220122136", "qs_edge_005_dev_invited_discovery_intake"),
}


def verify_governed_bundle(source, read_migration):
    digests = BUNDLE_DIGEST.findall(source)
    bundle = b"\n\n".join(read_migration(path) for path in BUNDLE_PATHS)
    if len(digests) != 1 or sha256(bundle).hexdigest() != digests[0]:
        raise ValueError("governed review bundle SHA-256 mismatch")
    return len(bundle)


def verify_corporate_archive(source, archive, canonical):
    digests = CORPORATE_ARCHIVE_DIGEST.findall(source)
    if len(digests) != 1 or sha256(archive).hexdigest() != digests[0]:
        raise ValueError("Corporate Dev archive SHA-256 mismatch")
    if sha256(archive).digest() == sha256(canonical).digest():
        raise ValueError("Dev archive must not be treated as the canonical migration")
    return len(archive)


def verify_ledger(source, read_migration):
    rows = ROW.findall(source)
    versions = [row[0] for row in rows]
    if len(versions) != len(SCOPE) or set(versions) != SCOPE:
        raise ValueError("migration scope missing, duplicated or unexpected")
    aliases = [row[2] for row in rows if row[2]]
    if len(set(aliases)) != len(aliases) or set(aliases) & SCOPE:
        raise ValueError("historical alias overlaps or is duplicated")
    if {row[0]: (row[2], row[3]) for row in rows if row[2]} != EXPECTED_ALIASES:
        raise ValueError("historical alias mapping mismatch")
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

    def test_governed_bundle_matches_source(self):
        self.assertEqual(verify_governed_bundle(self.source, self.read), 25194)

    def test_governed_bundle_modified_prefix_rejected(self):
        def changed(name):
            return self.read(name) + (b"\n" if name == BUNDLE_PATHS[0] else b"")
        with self.assertRaisesRegex(ValueError, "bundle SHA-256 mismatch"):
            verify_governed_bundle(self.source, changed)

    def test_governed_bundle_stale_digest_rejected(self):
        digest = BUNDLE_DIGEST.search(self.source).group(1)
        with self.assertRaisesRegex(ValueError, "bundle SHA-256 mismatch"):
            verify_governed_bundle(self.source.replace(digest, "0" * 64, 1), self.read)

    def test_corporate_archive_matches_recovered_source(self):
        archive = CORPORATE_ARCHIVE.read_bytes()
        canonical = self.read("20261226154308_corporate_intake_reconciliation.sql")
        self.assertEqual(verify_corporate_archive(self.source, archive, canonical), 33565)

    def test_corporate_archive_changed_bytes_rejected(self):
        archive = CORPORATE_ARCHIVE.read_bytes()
        canonical = self.read("20261226154308_corporate_intake_reconciliation.sql")
        with self.assertRaisesRegex(ValueError, "archive SHA-256 mismatch"):
            verify_corporate_archive(self.source, archive + b"\n", canonical)

    def test_corporate_archive_canonical_equivalence_rejected(self):
        archive = CORPORATE_ARCHIVE.read_bytes()
        with self.assertRaisesRegex(ValueError, "must not be treated as the canonical"):
            verify_corporate_archive(self.source, archive, archive)

    def test_corporate_archive_stale_digest_rejected(self):
        archive = CORPORATE_ARCHIVE.read_bytes()
        canonical = self.read("20261226154308_corporate_intake_reconciliation.sql")
        digest = CORPORATE_ARCHIVE_DIGEST.search(self.source).group(1)
        with self.assertRaisesRegex(ValueError, "archive SHA-256 mismatch"):
            verify_corporate_archive(self.source.replace(digest, "0" * 64, 1), archive, canonical)

    def test_historical_alias_remap_rejected(self):
        with self.assertRaisesRegex(ValueError, "alias mapping mismatch"):
            verify_ledger(self.source.replace("20261220030258", "20261220030259", 1), self.read)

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
