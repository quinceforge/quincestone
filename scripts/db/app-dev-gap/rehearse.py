"""QS-APP-015.1: source-derived Dev-gap model; never a hosted migration or backup."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
from collections import Counter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
ANCHOR = "07fa5053205418252b73d076cda6c88755b34b19"
FORWARD = """
20260915001453 20260915003926 20260915004800
20261207010000 20261207011000 20261221163747 20261221181203 20261229070000
20261231000100 20261231000200 20261231000300 20261231042142 20261231042552
20261231043952 20261231044950 20261231050035 20261231050652
""".split()
SUPERSEDED_MODEL_ONLY = {"20261120120000", "20261121130000"}
TABLES = ("auth.users", "public.workspaces", "public.workspace_members", "public.customers",
          "public.commerce_customers", "public.commerce_orders", "public.commerce_payments",
          "public.commerce_fulfillments", "public.commerce_refunds")
GAPS = {"missing dependency": 1, "missing public relation": 20,
        "missing private relation": 3, "missing RPC": 21}
ABORT = "QS_APP_015_INJECTED_ABORT"


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def execute(args, *, input_text=None, abort=False):
    proc = subprocess.run(args, input=input_text, text=True, capture_output=True,
                          timeout=150, check=False, cwd=ROOT)
    if abort:
        errors = [line for line in proc.stderr.splitlines() if "ERROR:" in line]
        require(proc.returncode == 3 and len(errors) == 1
                and errors[0].endswith(f"ERROR:  P0001: {ABORT}"),
                "Expected only deliberate final script abort (rc=%s): %s"
                % (proc.returncode, proc.stderr[-3000:]))
    else:
        require(proc.returncode == 0, proc.stderr[-3000:])
    return proc.stdout.strip()


def sql(query):
    return execute(["psql", DB, "-XAtq", "-v", "ON_ERROR_STOP=1"], input_text=query)


def files(paths, *, abort=False):
    args = ["psql", DB, "-XAtq", "-v", "ON_ERROR_STOP=1", "--single-transaction"]
    for path in paths:
        args.extend(["-f", str(path)])
    if abort:
        # psql -c failure uses a different exit status from script failure.
        # Run a final stdin script, with machine-checkable SQLSTATE.
        args.extend(["-v", "VERBOSITY=verbose", "-f", "-"])
        execute(args, input_text=f"do $$ begin raise exception '{ABORT}'; end $$;\n", abort=True)
    else:
        execute(args)


def selected():
    paths = sorted((ROOT / "supabase/migrations").glob("*.sql"))
    versions = {p.name[:14]: p for p in paths}
    require(len(paths) == len(versions) == 100, "Source inventory changed; re-review")
    require(len(FORWARD) == len(set(FORWARD)) == 17, "Invalid forward inventory")
    require(set(FORWARD) | SUPERSEDED_MODEL_ONLY <= versions.keys(), "Missing migration")
    manifest = json.loads((ROOT / "scripts/db/qs-app-014-migration-manifest.json").read_text())
    digests = {item["path"]: item["sha256"] for item in manifest["files"]}
    forward = [versions[v] for v in FORWARD]
    require(forward == sorted(forward), "Forward order changed")
    for path in forward:
        key = str(path.relative_to(ROOT))
        require(hashlib.sha256(path.read_bytes()).hexdigest() == digests.get(key),
                "Forward source digest mismatch: " + path.name)
    model = [p for p in paths if p.name[:14] not in set(FORWARD) | SUPERSEDED_MODEL_ONLY]
    require(len(model) == 81, "Expected 81 source model migrations")
    return model, forward


def readiness():
    return sql((ROOT / "scripts/db/qs-app-readiness.sql").read_text())


def baseline():
    require(sql("select to_regclass('public.workspaces') is null and "
                "to_regclass('public.deals') is null and "
                "to_regclass('public.commerce_stripe_events') is null;") == "t",
            "Expected fresh disposable instance")
    model, forward = selected()
    for path in sorted((ROOT / "supabase/tests/bootstrap").glob("*.sql")) + model:
        print("Model replay", path.name, flush=True)
        files([path])
    gaps = readiness()
    expected = (HERE / "expected-gaps.txt").read_text().splitlines()
    require(sorted(gaps.splitlines()) == sorted(expected), "Exact readiness gap set changed: " + gaps)
    require(Counter(line.split("|", 1)[0] for line in gaps.splitlines()) == GAPS,
            "Source-derived gap model differs from reviewed gap categories: " + gaps)
    require(sql("""
    select (to_regprocedure('private.commerce_touch_updated_at()') is not null
      and to_regprocedure('private.is_platform_operator(uuid)') is not null
      and to_regprocedure('private.is_platform_admin(uuid)') is not null
      and to_regprocedure('private.is_workspace_member(uuid)') is not null
      and to_regprocedure('private.is_reserved_discovery_message(text)') is not null
      and to_regprocedure('auth.uid()') is not null
      and to_regclass('public.commerce_audit_events') is not null
      and not exists(select order_id from public.commerce_fulfillments group by order_id having count(*)>1)
      and not exists(select 1 from public.commerce_refunds where provider='stripe'
          and status='succeeded' and provider_refund_id like 'evt_%')
      and not exists(select workspace_id,id from public.customers group by workspace_id,id having count(*)>1));
    """) == "t", "Model prerequisites or aggregate blockers differ")
    print("81 source-model migrations; 45 exact readiness gaps; prerequisite checks passed", flush=True)
    print("MODEL_METADATA_BEGIN\n" + sql((HERE / "baseline-fingerprints.sql").read_text()) + "\nMODEL_METADATA_END", flush=True)
    return gaps, forward


def data_snapshot():
    # Fixed synthetic tables only, no actual customer data. Compare complete old
    # rows after forward migration, allowing newly added columns only.
    return {table: [json.loads(line) for line in sql(
        f"select to_jsonb(t) from {table} t order by id;").splitlines()]
        for table in TABLES}


def catalog_snapshot():
    # Compare catalogs inside one disposable database; no raw result is emitted.
    return sql("""
    with objects as (
      select 'relation' kind, n.nspname||'.'||c.relname name,
        jsonb_build_array(c.relkind,c.relrowsecurity,c.relforcerowsecurity,c.relacl,
          pg_get_userbyid(c.relowner),case when c.relkind in ('v','m') then pg_get_viewdef(c.oid) end)::text details
        from pg_class c join pg_namespace n on c.relnamespace=n.oid
        where n.nspname in ('public','private') and c.relkind in ('r','p','v','m','S')
      union all
      select 'column', n.nspname||'.'||c.relname||'.'||a.attname,
        jsonb_build_array(format_type(a.atttypid,a.atttypmod),a.attnotnull,a.attacl,
          a.attidentity,a.attgenerated,pg_get_expr(d.adbin,d.adrelid))::text
        from pg_attribute a join pg_class c on c.oid=a.attrelid
        join pg_namespace n on n.oid=c.relnamespace
        left join pg_attrdef d on d.adrelid=c.oid and d.adnum=a.attnum
        where n.nspname in ('public','private') and c.relkind in ('r','p','v','m')
          and a.attnum>0 and not a.attisdropped
      union all
      select 'routine', n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')',
        jsonb_build_array(pg_get_functiondef(p.oid),p.proacl,pg_get_userbyid(p.proowner))::text
        from pg_proc p join pg_namespace n on p.pronamespace=n.oid
        where n.nspname in ('public','private') and p.prokind in ('f','p')
      union all
      select 'constraint', n.nspname||'.'||c.relname||'.'||x.conname,
        pg_get_constraintdef(x.oid)||' validated='||x.convalidated::text
        from pg_constraint x join pg_class c on x.conrelid=c.oid
        join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private')
      union all
      select 'index', schemaname||'.'||indexname,indexdef
        from pg_indexes where schemaname in ('public','private')
      union all
      select 'trigger', n.nspname||'.'||c.relname||'.'||t.tgname,
        pg_get_triggerdef(t.oid)||' enabled='||t.tgenabled::text
        from pg_trigger t join pg_class c on t.tgrelid=c.oid
        join pg_namespace n on n.oid=c.relnamespace
        where n.nspname in ('public','private') and not t.tgisinternal
      union all
      select 'policy', schemaname||'.'||tablename||'.'||policyname,
        jsonb_build_array(permissive,roles,cmd,qual,with_check)::text
        from pg_policies where schemaname in ('public','private')
    )
    select jsonb_build_array(kind,name,details) from objects order by kind,name,details;
    """)


def qualify_membership():
    before = data_snapshot()
    schema = catalog_snapshot()
    execute(["psql", DB, "-Xq", "-v", "ON_ERROR_STOP=1", "-f",
             str(HERE / "membership-qualification.sql")])
    require(before == data_snapshot() and schema == catalog_snapshot(),
            "Membership qualification changed persistent fixture or catalog")
    print("Source and hosted-style workspace policy passed five role contexts; no persistent change")


def preserve(before):
    after = data_snapshot()
    for table, expected in before.items():
        actual = {row["id"]: row for row in after[table]}
        require(len(actual) == len(expected), "Unexpected row count: " + table)
        for row in expected:
            require(row["id"] in actual and
                    all(actual[row["id"]].get(k) == v for k, v in row.items()),
                    "Changed existing record: " + table)


def archive(before, restore):
    directory = Path(os.environ["RUNNER_TEMP"]) / "qs-app-015-disposable-recovery"
    dump, receipt = directory / "baseline.dump", directory / "receipt.json"
    ids = execute(["docker", "ps", "--filter", "publish=54322", "--format", "{{.ID}}"]).split()
    require(len(ids) == 1, "Expected one loopback database container")
    container, = ids
    cmd = ["docker", "exec", "-i", "-e", "PGPASSWORD=postgres", container]
    connection = ["-h", "127.0.0.1", "-U", "postgres", "-d", "postgres"]
    if not restore:
        directory.mkdir(mode=0o700)
        args = ["pg_dump", *connection, "-Fc", "--data-only"]
        for table in TABLES:
            args.extend(["-t", table])
        with dump.open("xb") as output:
            subprocess.run(cmd + args, stdout=output, check=True, timeout=90)
        receipt.write_text(json.dumps({"container":container,"sha":os.environ["SOURCE_SHA"],
            "sha256":hashlib.sha256(dump.read_bytes()).hexdigest(),"rows":before}))
        print("Synthetic-only baseline archive created; SHA-256", hashlib.sha256(dump.read_bytes()).hexdigest())
    else:
        proof = json.loads(receipt.read_text())
        require(proof["container"] != container and proof["sha"] == os.environ["SOURCE_SHA"],
                "Restore requires distinct container and same source")
        require(not any(before.values()), "Recovery target fixture tables are not empty")
        require(hashlib.sha256(dump.read_bytes()).hexdigest() == proof["sha256"], "Archive changed")
        # A workspace insert normally creates its membership. The archive already
        # contains those exact rows. Suspend only that user trigger inside the
        # disposable restore transaction; foreign keys and all other triggers
        # remain active. Rollback automatically restores the trigger on failure.
        schema = catalog_snapshot()
        require(sql("select tgenabled from pg_trigger where tgrelid='public.workspaces'::regclass "
                    "and tgname='workspaces_create_owner_membership' and not tgisinternal;") == "O",
                "Expected enabled owner membership trigger")
        with dump.open("rb") as source:
            restored_sql = subprocess.run(cmd + ["pg_restore", "--data-only", "--file=-"],
                stdin=source, capture_output=True, text=True, check=True, timeout=90).stdout
        restore_script = (
            "alter table public.workspaces disable trigger workspaces_create_owner_membership;\n"
            + restored_sql
            + "\nalter table public.workspaces enable trigger workspaces_create_owner_membership;\n"
        )
        execute(cmd + ["psql", *connection, "-Xq", "-v", "ON_ERROR_STOP=1", "--single-transaction", "-f", "-"],
                input_text=restore_script)
        require(catalog_snapshot() == schema, "Restore changed the baseline catalog or trigger state")
        require(data_snapshot() == proof["rows"], "Restored synthetic row contents differ")
        dump.unlink()
        receipt.unlink()
        print("Synthetic archive restored in distinct local database; identities and records match")


def main():
    require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("DATABASE_URL") == DB,
            "Only run in approved disposable Actions database")
    require(sys.argv[1:] in ([], ["--restore"]), "Unknown mode")
    require(execute(["git","rev-parse","HEAD"]) == os.environ.get("SOURCE_SHA"),
            "Unexpected exact source")
    execute(["git","diff","--exit-code",ANCHOR,"HEAD","--","supabase/migrations","supabase/tests"])
    gaps, forward = baseline()
    require(not any(data_snapshot().values()), "Model fixture tables must start empty")
    restore = bool(sys.argv[1:])
    if restore:
        archive(data_snapshot(), True)
    else:
        files([HERE / "fixture.sql"])
        archive(data_snapshot(), False)
    before = data_snapshot()
    require(sum(map(len,before.values())) == 13 and all(before.values()), "Unexpected fixture count")
    qualify_membership()
    schema = catalog_snapshot()
    require(bool(schema), "Empty catalog snapshot")
    files(forward, abort=True)
    require(data_snapshot() == before and catalog_snapshot() == schema and readiness() == gaps,
            "Forced abort changed rows, catalog, or gap set")
    print("Forced rollback preserved all 13 synthetic rows and catalog snapshot", flush=True)
    files(forward)
    require(not readiness(), "App structural gaps remain after selected forward sequence")
    require(sql("select count(*) from private.qde_sandbox_admission;") == "0",
            "Sandbox admission must remain unseeded")
    preserve(before)
    qualify_membership()
    print("17-file forward attempt passed; all 13 prior synthetic rows preserved; admission remains closed")
    print("Source-derived Dev-gap rehearsal passed (not hosted parity or migration authorization).")


if __name__ == "__main__":
    main()
