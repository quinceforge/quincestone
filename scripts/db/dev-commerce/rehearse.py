"""Disposable GitHub Actions rehearsal. No remote target or SQL export option."""
import hashlib
import json
import os
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
SCHEMA = "6b416508283dc1195e99672a3ad913a88ff833c57afea20dedb8416e8296e94e"
GAPS = "465db32bf18bd6c5d8c72b6b7dd46dc004a4128fe843314572ecc7ce41458263"
BASE = """
20260906231015
20260906232657
20260907205712
20260907205717
20260907205745
20260911214202
20260911220653
20260911220755
20260914180836
20261206030000
20261206150000
20261221041328
"""
FORWARD = """
20260907235416
20260908000142
20261206034000
20261206035000
20261206040000
20261206041000
20261206042000
20261206043000
20261207010000
20261207011000
20261221163747
20261221181203
20261228130000
"""
ABORT = "QS019 injected abort"


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def sql(query, abort=False):
    proc = subprocess.run(
        ["psql", DB, "-XAtq", "-v", "ON_ERROR_STOP=1"],
        text=True, input=query, capture_output=True, timeout=90, check=False,
    )
    if abort:
        require(proc.returncode == 3 and f"ERROR:  {ABORT}" in proc.stderr,
                "Expected deliberate abort only\n" + proc.stderr[-2000:])
    else:
        require(proc.returncode == 0, proc.stderr[-2000:])
    return sorted(proc.stdout.splitlines())


def digest(lines):
    return hashlib.sha256(("\n".join(lines) + "\n").encode()).hexdigest()


def ddl(versions):
    parts = []
    for version in versions.split():
        path, = (ROOT / "supabase/migrations").glob(version + "_*.sql")
        source = path.read_text()
        if version == "20260907205712":
            # Stop before the product and QA seed.
            source, _ = source.split("insert into public.commerce_products(")
        if version == "20260907235416":
            # Skip legacy media promotion, intermediate view and merchandising.
            source, _ = source.split("drop view if exists public.commerce_catalog;")
            prefix = "update public.commerce_product_media set publication_status="
            require(source.count(prefix) == 1, "Media backfill changed")
            source = "\n".join(line for line in source.splitlines()
                               if not line.startswith(prefix))
        parts.append(source)
    return "\n".join(parts)


def snapshot():
    tables = """
        account_notification_preferences account_saved_products account_support_requests commerce_addresses
        commerce_audit_events commerce_bundle_items commerce_bundles commerce_cart_items
        commerce_carts commerce_customers commerce_discounts commerce_fulfillments
        commerce_inventory commerce_order_items commerce_orders commerce_payments
        commerce_product_media commerce_product_qa commerce_products commerce_refunds
        commerce_return_items commerce_returns commerce_supplier_products commerce_suppliers
        commerce_variants platform_admins platform_audit_events
    """.split()
    return {name: [json.loads(row) for row in sql(
        f"select to_jsonb(t) from public.{name} t;")] for name in tables}


def verify_rows(before):
    after = snapshot()
    departments = {"companion": "pet", "home-outdoor": "home"}
    for name, rows in before.items():
        require(len(after[name]) == len(rows), f"Row count changed in {name}")
        for row in rows:
            expected = dict(row)
            if name == "commerce_products" and row["collection"] in departments:
                expected["collection"] = departments[row["collection"]]
                del expected["updated_at"]
            require(sum(expected.items() <= actual.items() for actual in after[name]) == 1,
                    f"Missing or changed legacy record in {name}")
    require(sql("select verification_status,publication_status from commerce_product_media;")
            == ["unverified|unpublished"], "Legacy media promoted")
    require(sql("set role anon; select count(*) from commerce_catalog;") == ["0"],
            "Private product exposed")


def main():
    require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("DATABASE_URL") == DB,
            "Only run on the isolated Actions database")
    require(sql("select to_regclass('public.commerce_products') is null;") == ["t"],
            "Expected empty database")
    bootstrap = (ROOT / "supabase/tests/bootstrap/rls_auto_enable.sql").read_text()
    sql("\n".join(["begin;", bootstrap, (HERE / "defaults.sql").read_text(), ddl(BASE),
                   (HERE / "grants.sql").read_text(), "commit;"]))
    manifest = (HERE / "schema.sql").read_text()
    readiness = (HERE.parent / "commerce-readiness.sql").read_text()
    schema = sql(manifest)
    gaps = sql(readiness)
    print(f"Initial schema {len(schema)} groups {digest(schema)}; {len(gaps)} gaps {digest(gaps)}")
    require(digest(schema) == SCHEMA and digest(gaps) == GAPS,
            "Starting schema or findings differ from Dev. Check drift before continuing.")

    sql((HERE / "fixture.sql").read_text())
    authority = (HERE / "authority.sql").read_text()
    before = snapshot()
    require(len(before) == 27 and sum(map(len, before.values())) == 18, "Unexpected fixture count")
    sql(authority)
    storage = """
      select id from storage.buckets where id='commerce-product-media-private'
      union all select policyname from pg_policies where schemaname='storage'
        and policyname='commerce_private_media_no_client_access';
    """
    require(not sql(storage), "Storage fixture already exists")
    changes = "begin;\n" + ddl(FORWARD) + "\n"
    sql(changes + f"do $$ begin raise exception '{ABORT}'; end $$;", abort=True)
    require(sql(manifest) == schema and sql(readiness) == gaps and not sql(storage)
            and snapshot() == before, "Abort left changes behind")
    sql(authority)
    print("Forced rollback restored schema, findings, storage checks and 18 public records")
    sql(changes + "commit;")
    remaining = sql(readiness)
    require(not remaining, f"Unresolved issues: {remaining}")
    require(len(sql(storage)) == 2, "Missing storage controls")
    sql(authority)
    verify_rows(before)
    print("Verified customer links, audit history and role deactivation before, after abort and after commit.")
    print("Zero outstanding readiness findings. Verified 18 public records across 27 tables and legacy media privacy.")
    print("Dev baseline matched. Disposable rehearsal passed.")


if __name__ == "__main__":
    main()
