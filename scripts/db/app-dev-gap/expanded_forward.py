"""Host-default-aware local proof of the proposed 29-file forward sequence."""
import hashlib
import json
import os
import sys
from rehearse import DB, ANCHOR, HERE, ROOT, execute, require, sql, files, archive, data_snapshot, catalog_snapshot, preserve
from dev_ledger_model import reconstruct

BASELINE = {
    "LEDGER_APP": "0f3f8cb33c1ff28c0aa0706fc88299cef70dc16546f92929be9a3771a354b019",
    "LEDGER_COMMERCE": "4c116725f7657794a680951f312108acc11932a16b569f57052b5d06dec47f15",
    "LEDGER_PRIVILEGES": "7d0ef3027fc84058de46c48441338a172726bbbc00e4807a32deb67a0aeb8e12",
    "LEDGER_CATALOG": "7654690619d670a74e4cd5b70867916cbe534c818b2a671d048bca3e5a809d07"
}
QUERIES = {
    "LEDGER_APP": ROOT/"scripts/db/qs-app-readiness.sql",
    "LEDGER_COMMERCE": ROOT/"scripts/db/commerce-readiness.sql",
    "LEDGER_PRIVILEGES": HERE/"privilege-surface.sql",
    "LEDGER_CATALOG": HERE/"baseline-fingerprints.sql",
}

def local_creator_defaults():
    require(sql("select current_user;") == "postgres", "Unexpected creator")
    require(sql("select count(*) from pg_tables where schemaname in ('public','private');") == "0",
            "Expected empty local database")
    # Mirror observed hosted postgres creator defaults only in the disposable model.
    sql("""
    alter default privileges for role postgres in schema public
      revoke all on tables from anon, authenticated, service_role;
    alter default privileges for role postgres in schema public
      grant maintain on tables to anon, authenticated;
    alter default privileges for role postgres in schema public
      grant maintain, references, trigger, truncate on tables to service_role;
    alter default privileges for role postgres in schema public
      revoke all on functions from anon, authenticated, service_role;
    alter default privileges for role postgres in schema public
      revoke all on sequences from anon, authenticated, service_role;
    """)

def baseline():
    local_creator_defaults()
    reconstruct()
    results = {}
    for label, path in QUERIES.items():
        rows = sorted(sql(path.read_text()).splitlines())
        digest = hashlib.sha256("\n".join(rows).encode()).hexdigest()
        print(label+"_BEGIN", flush=True)
        print("\n".join(rows), flush=True)
        print(label+"_END", flush=True)
        print(f"{label} host-baseline match: {digest == BASELINE[label]} ({len(rows)} rows)", flush=True)
        results[label] = digest
    require(results == BASELINE, "Host-default reconstruction differs; no forward attempt admitted")
    print("All 414 captured host-baseline comparison rows match", flush=True)

def selected():
    payload = json.loads((HERE/"expanded-forward-manifest.json").read_text())
    require(payload["anchor"] == ANCHOR and len(payload["files"]) == 29, "Unexpected expanded inventory")
    paths = []
    for item in payload["files"]:
        name = item["file"]
        require(name == os.path.basename(name) and name.endswith(".sql"), "Invalid source path")
        p = ROOT/"supabase/migrations"/name
        require(hashlib.sha256(p.read_bytes()).hexdigest() == item["sha256"], "Source digest mismatch: "+name)
        paths.append(p)
    require(paths == sorted(set(paths)), "Forward sequence is not unique and ordered")
    return paths

def gap_snapshot():
    return {label: sql(QUERIES[label].read_text()) for label in ("LEDGER_APP","LEDGER_COMMERCE")}

def main():
    require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("DATABASE_URL") == DB,
            "Only run in approved disposable Actions database")
    require(sys.argv[1:] in ([],["--restore"]), "Unknown mode")
    require(execute(["git","rev-parse","HEAD"]) == os.environ.get("SOURCE_SHA"), "Unexpected exact source")
    execute(["git","diff","--exit-code",ANCHOR,"HEAD","--","supabase/migrations","supabase/tests"])
    forward = selected()
    baseline()
    prior = gap_snapshot()
    require(not any(data_snapshot().values()), "Synthetic fixture tables must start empty")
    restore = bool(sys.argv[1:])
    if restore:
        archive(data_snapshot(), True)
    else:
        files([HERE/"fixture.sql"])
        archive(data_snapshot(), False)
    before = data_snapshot()
    require(sum(map(len,before.values())) == 13 and all(before.values()), "Unexpected synthetic fixture count")
    schema = catalog_snapshot()
    files(forward, abort=True)
    require(data_snapshot() == before and catalog_snapshot() == schema and gap_snapshot() == prior,
            "Forced abort changed catalog, fixtures or gaps")
    print("Expanded 29-file forced rollback preserved synthetic records and both readiness reports", flush=True)
    files(forward)
    after = gap_snapshot()
    print("POST_FORWARD_APP_BEGIN\n"+after["LEDGER_APP"]+"\nPOST_FORWARD_APP_END", flush=True)
    print("POST_FORWARD_COMMERCE_BEGIN\n"+after["LEDGER_COMMERCE"]+"\nPOST_FORWARD_COMMERCE_END", flush=True)
    require(not any(after.values()), "Full App or commercial readiness gaps remain")
    require(sql("select count(*) from private.qde_sandbox_admission;") == "0", "Sandbox admission must remain closed")
    preserve(before)
    print("Expanded 29-file forward sequence closed both readiness inventories and preserved synthetic rows", flush=True)

if __name__ == "__main__":
    main()
