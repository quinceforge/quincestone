#!/usr/bin/env bash
# Replays the tracked migration history into a disposable local Supabase Postgres,
# then runs every SQL regression test in supabase/tests.
#
# Never point DATABASE_URL at a hosted project. The script refuses any host that is
# not loopback, because it creates and destroys data.
#
#   DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres scripts/db/replay-migrations.sh
#
# Order:
#   1. supabase/tests/bootstrap/*.sql   objects the hosted platform provides but no migration creates
#   2. supabase/migrations/*.sql        each in its own transaction, in filename order
#   3. supabase/tests/*.sql             each in its own psql session, ON_ERROR_STOP
#   4. supabase/tests/concurrency/<name>/
#        setup.sql   committed fixture (the database is disposable; use unique ids)
#        worker.sql  run by WORKERS (default 8) parallel sessions, each with -v worker=<n>;
#                    a worker may fail with an expected error, the assertion decides
#        assert.sql  raises if the outcome of the race is wrong
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
case "$DATABASE_URL" in
  *@127.0.0.1:*|*@localhost:*|*@\[::1\]:*) ;;
  *) echo "refusing non-loopback DATABASE_URL" >&2; exit 2 ;;
esac

root="$(cd "$(dirname "$0")/../.." && pwd)"
psql_run() { psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

phase="${1:-all}"

if [[ "$phase" == all || "$phase" == migrations ]]; then
  python3 "$root/scripts/db/verify-qs-app-migration-manifest.py"
  for f in "$root"/supabase/tests/bootstrap/*.sql; do
    [[ -e "$f" ]] || continue
    echo "bootstrap  $(basename "$f")"
    psql_run --single-transaction -f "$f"
  done
  count=0
  for f in "$root"/supabase/migrations/*.sql; do
    echo "migration  $(basename "$f")"
    psql_run --single-transaction -f "$f"
    count=$((count + 1))
  done
  echo "applied $count migrations"
fi

if [[ "$phase" == all || "$phase" == tests ]]; then
  failed=0; passed=0
  for f in "$root"/supabase/tests/*.sql; do
    [[ -e "$f" ]] || continue
    if psql_run -f "$f" >/tmp/sqltest.out 2>&1; then
      echo "pass       $(basename "$f")"; passed=$((passed + 1))
    else
      echo "FAIL       $(basename "$f")"; sed 's/^/           /' /tmp/sqltest.out; failed=$((failed + 1))
    fi
  done
  echo "sql tests: $passed passed, $failed failed"
  [[ $failed -eq 0 ]]
  app_gaps="$(psql_run -At -f "$root/scripts/db/qs-app-readiness.sql")"
  if [[ -n "$app_gaps" ]]; then
    printf "%s\n" "$app_gaps" >&2
    echo "QS App structural readiness blocked" >&2
    exit 1
  fi
  echo "QS App structural readiness: no catalog gaps in disposable replay."
fi

if [[ "$phase" == all || "$phase" == concurrency ]]; then
  workers="${WORKERS:-8}"; failed=0; passed=0
  for d in "$root"/supabase/tests/concurrency/*/; do
    [[ -d "$d" ]] || continue
    name="$(basename "$d")"
    [[ -f "$d/setup.sql" ]] && psql_run -f "$d/setup.sql" >/dev/null
    pids=()
    for i in $(seq 1 "$workers"); do
      psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 -v worker="$i" -f "$d/worker.sql" >"/tmp/conc-$name-$i.out" 2>&1 &
      pids+=("$!")
    done
    for p in "${pids[@]}"; do wait "$p" || true; done
    if psql_run -f "$d/assert.sql" >"/tmp/conc-$name.out" 2>&1; then
      echo "pass       concurrency/$name ($workers workers)"; passed=$((passed + 1))
    else
      echo "FAIL       concurrency/$name"; sed 's/^/           /' "/tmp/conc-$name.out"
      for i in $(seq 1 "$workers"); do sed "s/^/           worker $i: /" "/tmp/conc-$name-$i.out"; done
      failed=$((failed + 1))
    fi
  done
  echo "concurrency tests: $passed passed, $failed failed"
  [[ $failed -eq 0 ]]
fi
