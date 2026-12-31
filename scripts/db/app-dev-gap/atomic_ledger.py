"""QS-APP-017.1: local-only atomic forward and migration-ledger proof.

No hosted apply mechanism. The existing ledger values below are synthetic
and deliberately incompatible with a hosted ledger. Source SQL is unchanged.
"""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

from rehearse import DB, ANCHOR, HERE, ROOT, execute, require, sql, files, archive, data_snapshot, catalog_snapshot, preserve
from dev_ledger_model import split_sql
from expanded_forward import baseline, selected, gap_snapshot, catalogue_rows, storage_state, verify_catalogue, BUCKETS

LEDGER = "supabase_migrations.schema_migrations"
COLLISION = "QS_APP_017_LEDGER_COLLISION"

def quote(value):
    return "'" + value.replace("'", "''") + "'"

def read_ledger():
    return [json.loads(row) for row in sql(
        f"select to_jsonb(m) from {LEDGER} m order by version;").splitlines()]

def prepare_history():
    # The hosted column contract was confirmed read-only. Local CLI versions
    # may create fewer columns; normalize ONLY this disposable ledger.
    sql(f"""
      create schema if not exists supabase_migrations;
      create table if not exists {LEDGER} (version text primary key);
      alter table {LEDGER} add column if not exists statements text[];
      alter table {LEDGER} add column if not exists name text;
      alter table {LEDGER} add column if not exists created_by text;
      alter table {LEDGER} add column if not exists idempotency_key text;
      alter table {LEDGER} add column if not exists rollback text[];
      do $$ begin
      if not exists (select 1 from pg_constraint where conrelid='{LEDGER}'::regclass
        and contype='u' and pg_get_constraintdef(oid)='UNIQUE (idempotency_key)') then
        alter table {LEDGER} add constraint schema_migrations_idempotency_key_key unique(idempotency_key);
      end if;
      end $$;
    """)
    require(sql("select string_agg(column_name||':'||udt_name,',' order by column_name) "
        "from information_schema.columns where table_schema='supabase_migrations' and table_name='schema_migrations';")
        == "created_by:text,idempotency_key:text,name:text,rollback:_text,statements:_text,version:text", "Unexpected local ledger shape")
    require(not read_ledger(), "Expected empty local ledger")
    recipe = json.loads((HERE/"dev-ledger-recipe.json").read_text())
    versions = [record["version"] for record in recipe["records"]]
    require(len(versions) == len(set(versions)) == 31, "Unexpected historic version inventory")
    for version in versions:
        require(len(version) == 14 and version.isdigit(), "Invalid historic version")
        sql(f"insert into {LEDGER}(version,name,statements,created_by,idempotency_key,rollback) values "
            f"('{version}','qs_synthetic_{version}',array['-- synthetic original {version}'],"
            f"'qs_local_model','qs_synthetic_{version}',array['-- synthetic rollback {version}']);")
    return read_ledger()

def make_transaction(directory, forward, previous):
    versions = [path.name[:14] for path in forward]
    require(len(versions) == len(set(versions)) == 31, "Unexpected forward versions")
    require(not set(versions) & {row["version"] for row in previous}, "Historic version collision")
    guard = directory/"guard.sql"
    ledger_sql = directory/"ledger.sql"
    # Re-entrancy and accidental-host execution fail BEFORE any source SQL.
    # Lock the ledger across all 31 DDL files and history inserts; no partial
    # history or schema commit is allowed.
    expected = quote(json.dumps(previous, ensure_ascii=False))
    guard.write_text(f"""
set local lock_timeout='5s';
set local standard_conforming_strings=on;
lock table {LEDGER} in exclusive mode;
do $guard$ begin
  if (select count(*) from {LEDGER} where version in ({','.join(map(quote,versions))})) <> 0 then
    raise exception '{COLLISION}';
  end if;
  if (select jsonb_agg(to_jsonb(m) order by version) from {LEDGER} m) is distinct from {expected}::jsonb
    or (select count(*) from {LEDGER} where created_by='qs_local_model' and name like 'qs_synthetic_%') <> 31 then
    raise exception 'QS_APP_017_NOT_DISPOSABLE_LEDGER';
  end if;
end $guard$;
""")
    expected_rows=[]
    inserts=[]
    for path in forward:
        version,name=path.stem.split("_",1)
        statements=split_sql(path.read_text())
        require(bool(statements),"Empty source file: "+path.name)
        row={"version":version,"name":name,"statements":statements,
             "created_by":None,"idempotency_key":None,"rollback":None}
        expected_rows.append(row)
        # Exact ordered source statements, not synthetic "applied" markers.
        payload=quote(json.dumps(statements,ensure_ascii=False))
        inserts.append(f"insert into {LEDGER}(version,name,statements) values "
            f"({quote(version)},{quote(name)},array(select value from jsonb_array_elements_text({payload}::jsonb) "
            "with ordinality as s(value,ord) order by ord));")
    ledger_sql.write_text("\n".join(inserts)+"\n")
    return guard, ledger_sql, sorted(previous+expected_rows,key=lambda row:row["version"])

def duplicate_rejection(guard, forward, ledger_sql):
    args=["psql",DB,"-XAtq","-v","ON_ERROR_STOP=1","--single-transaction"]
    for path in [guard,*forward,ledger_sql]:
        args.extend(["-f",str(path)])
    proc=subprocess.run(args,cwd=ROOT,text=True,capture_output=True,timeout=150,check=False)
    errors=[line for line in proc.stderr.splitlines() if "ERROR:" in line]
    require(proc.returncode==3 and len(errors)==1 and errors[0].endswith(COLLISION),
            "Expected explicit duplicate-version rejection before source execution")

def main():
    require(os.environ.get("GITHUB_ACTIONS")=="true" and os.environ.get("DATABASE_URL")==DB,
            "Only the disposable Actions loopback database is admitted")
    require(sys.argv[1:] in ([],["--restore"]),"Unknown mode")
    require(execute(["git","rev-parse","HEAD"])==os.environ.get("SOURCE_SHA"),"Unexpected source")
    execute(["git","diff","--exit-code",ANCHOR,"HEAD","--","supabase/migrations","supabase/tests"])
    forward=selected()
    baseline()
    previous=prepare_history()
    prior=gap_snapshot()
    require(not any(data_snapshot().values()),"Fixture tables not empty")
    if sys.argv[1:]:
        archive(data_snapshot(),True)
    else:
        files([HERE/"fixture.sql"])
        archive(data_snapshot(),False)
    before=data_snapshot()
    require(sum(map(len,before.values()))==13 and all(before.values()),"Expected 13 archive fixture rows")
    require(not any(catalogue_rows().values()),"Expected empty catalogue")
    require(sql(f"select count(*) from storage.buckets where id in {BUCKETS};")=="0","Expected empty scoped storage")
    files([HERE/"catalogue-fixture.sql"])
    catalogue_before=catalogue_rows()
    require(all(len(rows)==2 for rows in catalogue_before.values()),"Expected six catalogue fixture rows")
    storage_before=storage_state()
    schema=catalog_snapshot()
    with tempfile.TemporaryDirectory(prefix="qs-local-ledger-") as t:
        guard,ledger_sql,expected=make_transaction(Path(t),forward,previous)
        sequence=[guard,*forward,ledger_sql]
        files(sequence,abort=True)
        require(read_ledger()==previous and data_snapshot()==before and catalog_snapshot()==schema
                and gap_snapshot()==prior and catalogue_rows()==catalogue_before and storage_state()==storage_before,
                "Failure rolled back neither all schema/data nor all ledger records")
        print("Injected abort preserved all 31 old synthetic history rows and all scoped schema/data",flush=True)
        files(sequence)
        require(read_ledger()==expected and len(expected)==62,"Ledger entry content/order mismatch")
        require(not any(gap_snapshot().values()),"App or commerce readiness findings remain")
        require(sql("select count(*) from private.qde_sandbox_admission;")=="0","Sandbox admission must remain closed")
        preserve(before)
        verify_catalogue(catalogue_before)
        after=(read_ledger(),data_snapshot(),catalog_snapshot(),catalogue_rows(),storage_state(),gap_snapshot())
        duplicate_rejection(guard,forward,ledger_sql)
        require(after==(read_ledger(),data_snapshot(),catalog_snapshot(),catalogue_rows(),storage_state(),gap_snapshot()),
                "Duplicate attempt changed schema/data/history")
    print("Atomic success: 31 preserved old ledger rows + 31 exact source records; duplicate attempt denied",flush=True)
    print("Local synthetic history proof only; not hosted ledger approval, backup or restore evidence",flush=True)

if __name__=="__main__":
    main()
