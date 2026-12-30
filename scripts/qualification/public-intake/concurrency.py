"""Synthetic-only concurrent PostgreSQL qualification; no third-party dependencies."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import stat
import subprocess
import time


def check(condition, message):
    if not condition:
        raise RuntimeError(message)


socket = Path(os.environ.get("PGHOST", ""))
check(socket.is_absolute() and os.environ.get("PGDATABASE") == "qs_intake_fixture"
      and os.environ.get("PGOPTIONS") == "-c qs.intake_lab=synthetic-only"
      and stat.S_ISSOCK((socket / ".s.PGSQL.5432").stat().st_mode),
      "disposable Unix socket required")


def call(statement):
    return subprocess.run(
        ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"],
        input=statement, text=True, capture_output=True, timeout=30, check=False,
    )


def sql(statement):
    result = call(statement)
    check(result.returncode == 0, result.stderr)
    return result.stdout.strip()


def race(statements):
    with ThreadPoolExecutor(max_workers=len(statements)) as pool:
        return list(pool.map(call, statements))


def literal(value):
    return "'" + value.replace("'", "''") + "'"


def intake(key, message="Synthetic concurrent qualification"):
    payload = json.dumps({"name": "Concurrent Fixture", "email": "concurrency@example.invalid",
                          "message": message, "company_site": ""})
    return ("SET ROLE service_role; SELECT public.submit_public_intake_v2("
            + literal(key) + ",'contact_messages'," + literal(payload) + "::jsonb);")


def count(table, column, key):
    # Table and column identifiers are fixed by the fixture below, never external input.
    return sql(f"SELECT count(*) FROM {table} WHERE {column}={literal(key)};")


def one_winner(results, error):
    check(sum(r.returncode == 0 for r in results) == 1, "expected one winner")
    check(any(r.returncode != 0 and error in r.stderr for r in results), "unexpected loser error")


sql("DO $$ BEGIN IF current_database() <> 'qs_intake_fixture' OR "
    "current_setting('qs.intake_lab',true) IS DISTINCT FROM 'synthetic-only' "
    "THEN RAISE EXCEPTION 'disposable database required'; END IF; END $$;")
same = "10000000-0000-4000-8000-000000000001"
conflict = "10000000-0000-4000-8000-000000000002"
rollback = "10000000-0000-4000-8000-000000000003"
review = "10000000-0000-4000-8000-000000000004"
results = race([intake(same)] * 8)
check(all(r.returncode == 0 and r.stdout.strip() == same for r in results), "same retry failed")
for key in (same, conflict):
    if key == conflict:
        one_winner(race([intake(key), intake(key, "Different synthetic qualification")]), "request conflict")
    check(count("public.contact_messages", "id", key) == "1", "duplicate target")
    check(count("public.public_intake_lab_receipts", "request_id", key) == "1", "duplicate receipt")
sql(f"INSERT INTO public.contact_messages(id,name,email,message) VALUES ({literal(rollback)},"
    "'Existing fixture','existing@example.invalid','Synthetic prior record');")
result = call(intake(rollback))
check(result.returncode != 0 and "duplicate key" in result.stderr, "unexpected target collision result")
check(count("public.public_intake_lab_receipts", "request_id", rollback) == "0", "receipt not rolled back")
check(sql(f"SELECT email FROM public.contact_messages WHERE id={literal(rollback)};")
      == "existing@example.invalid", "existing target changed")

# Avoid crossing quota minute/hour boundaries.
seconds = float(sql("SELECT extract(second from clock_timestamp());"))
if seconds > 40:
    time.sleep(61 - seconds)
sql("TRUNCATE public.public_intake_lab_quota;")
window = sql("SELECT date_trunc('minute',now());")


def quota(fingerprints, accepted):
    results = race(["SET ROLE service_role; SELECT public.consume_public_intake_quota("
                    + literal(key) + ");" for key in fingerprints])
    check(all(r.returncode == 0 for r in results), "quota RPC failed")
    outputs = [r.stdout.strip() for r in results]
    check(outputs.count("t") == accepted and outputs.count("f") == len(outputs) - accepted,
          "unexpected quota acceptance")
    check(sql("SELECT date_trunc('minute',now());") == window, "quota window crossed")


quota(["c" * 64] * 12, 5)
check(sql("SELECT used FROM public.public_intake_lab_quota WHERE bucket=repeat('c',64);") == "5",
      "email quota persistence mismatch")
sql("UPDATE public.public_intake_lab_quota SET used=52 WHERE bucket='global';")
quota([format(i, "064x") for i in range(1, 13)], 8)
check(sql("SELECT used FROM public.public_intake_lab_quota WHERE bucket='global';") == "60",
      "global quota persistence mismatch")
sql(f"INSERT INTO public.assessment_requests(id,name,email,message) VALUES ({literal(review)},"
    "'Review fixture','review@example.invalid','Synthetic review competition');")
report = json.dumps({"version": 1, "status": "reviewed", "evidence": "Synthetic evidence only",
                     "recommendation": "Synthetic recommendation", "limitations": "Synthetic limitations"})
prefix = ("SET ROLE authenticated; SELECT set_config('qs.fixture_actor',"
          "'00000000-0000-4000-8000-000000000001',false); "
          "SELECT (public.decide_assessment_review(" + literal(review))
one_winner(race([prefix + ",'approved','Synthetic competing review'," + literal(report) + "::jsonb)).assessment_status;",
                 prefix + ",'rejected','Synthetic competing review',NULL)).assessment_status;"]), "assessment unavailable")
check(count("private.fixture_audit", "resource_id", review) == "1", "duplicate review audit")
check(sql("SELECT count(*) FROM private.fixture_audit a JOIN public.assessment_requests r "
          "ON a.resource_id=r.id WHERE r.id=" + literal(review)
          + " AND a.actor=r.reviewed_by AND a.action='assessment.review.'||r.assessment_status;") == "1",
      "review audit mismatch")
print("PASS: concurrent same-key receipt, mismatched replay, receipt rollback, per-email/global quota and terminal review audit")
