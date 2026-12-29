"""Disposable GitHub Actions rehearsal. No remote target or SQL export option."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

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
PAYMENT_READY = "20261229070000"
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


def archive(before, restore):
    # Use the database container's matching PostgreSQL tools. No remote endpoint,
    # arbitrary dump input or uploaded artifact. Only runner-local synthetic data.
    root = Path(os.environ["RUNNER_TEMP"]) / "qs021-recovery"
    dump = root / "baseline.dump"
    receipt = root / "receipt.json"
    ids = subprocess.check_output(
        ["docker", "ps", "--filter", "publish=54322", "--format", "{{.ID}}"],
        text=True, timeout=15).split()
    require(len(ids) == 1, "Expected one local database container")
    container, = ids
    cmd = ["docker", "exec", "-i", "-e", "PGPASSWORD=postgres", container]
    connection = ["-h", "127.0.0.1", "-U", "postgres", "-d", "postgres"]
    identities = "select id from auth.users order by id;"
    if not restore:
        root.mkdir(mode=0o700)
        users = sql(identities)
        require(len(users) == 2, "Unexpected Auth data")
        args = ["pg_dump", *connection, "-Fc", "--data-only", "-t", "auth.users"]
        for name in before:
            args.extend(["-t", "public." + name])
        with dump.open("xb") as output:
            subprocess.run(cmd + args, stdout=output, check=True, timeout=90)
        checksum = hashlib.sha256(dump.read_bytes()).hexdigest()
        receipt.write_text(json.dumps(dict(source=container, users=users, rows=before,
                                           digest=checksum, sha=os.environ["SOURCE_SHA"])))
        print("Created disposable baseline archive", checksum)
        return
    proof = json.loads(receipt.read_text())
    require(proof["source"] != container and proof["sha"] == os.environ["SOURCE_SHA"],
            "Recovery requires a distinct container and identical source")
    require(not any(before.values()) and not sql(identities), "Restore target not empty")
    require(hashlib.sha256(dump.read_bytes()).hexdigest() == proof["digest"], "Archive changed")
    with dump.open("rb") as source:
        subprocess.run(cmd + ["pg_restore", *connection, "--single-transaction",
                              "--exit-on-error", "--data-only"], stdin=source,
                       check=True, timeout=90)
    require(snapshot() == proof["rows"] and sql(identities) == proof["users"],
            "Restored records or Auth identities differ")
    dump.unlink()
    receipt.unlink()
    print("Restored 18 public records and two Auth identities in a fresh database")


def audit_conflicts():
    # Compare the installed routine bodies, owners and privileges on each side
    # of the final migration. Abort the transaction on any additional drift.
    return """
      create temporary table qs021_before on commit drop as
        select oid, proowner, proacl, pg_get_functiondef(oid) as body
        from pg_proc where oid in (
          'private.commerce_lock_private_product(uuid,timestamptz)'::regprocedure,
          'public.commerce_publish_reviewed_product(uuid,timestamptz)'::regprocedure,
          'public.commerce_review_private_media(uuid,timestamptz,uuid,text,text)'::regprocedure
        );
    """ + ddl("20261228130000") + """
      do $diff$
      begin
        if (select count(*) from qs021_before) <> 3 or exists (
          select 1 from qs021_before b left join pg_proc p on p.oid=b.oid
          where b.proowner is distinct from p.proowner or b.proacl is distinct from p.proacl
             or regexp_count(b.body, '40001') <> 1
             or replace(b.body,'40001','PT409') is distinct from pg_get_functiondef(p.oid)
        ) then raise exception 'Unexpected conflict routine change';
        end if;
      end
      $diff$;
    """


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

    require(sys.argv[1:] in ([], ["--restore"]), "Unknown rehearsal mode")
    if sys.argv[1:]:
        archive(snapshot(), True)
    else:
        sql((HERE / "fixture.sql").read_text())
        archive(snapshot(), False)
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
    payment_rpc_absent = "select to_regprocedure('public.shop_payment_processing_ready()') is null;"
    require(sql(payment_rpc_absent) == ["t"], "Unexpected checkout readiness function in historical baseline")
    prior, last = FORWARD.strip().rsplit("\n", 1)
    require(last == "20261228130000", "Re-review final migration order")
    # Preserve the historical conflict-routine audit, then add the later checkout
    # prerequisite in the same transaction, on both fresh and restored paths.
    changes = "begin;\n" + ddl(prior) + "\n" + audit_conflicts() + "\n" + ddl(PAYMENT_READY) + "\n"
    sql(changes + f"do $$ begin raise exception '{ABORT}'; end $$;", abort=True)
    require(sql(manifest) == schema and sql(readiness) == gaps and not sql(storage)
            and snapshot() == before and sql(payment_rpc_absent) == ["t"], "Abort left changes behind")
    sql(authority)
    print("Forced rollback restored schema, findings, storage checks and 18 public records")
    sql(changes + "commit;")
    print("Verified three installed routine diffs, unchanged owners and ACLs")
    require(sql(payment_rpc_absent) == ["f"], "Checkout readiness migration missing")
    # Verify success, denied public execution and fail-closed reconciliation loss;
    # the existing SQL regression rolls back its own temporary changes.
    sql((ROOT / "supabase/tests/shop_payment_processing_ready.sql").read_text())
    print("Verified server-only checkout readiness and reconciliation denial")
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
