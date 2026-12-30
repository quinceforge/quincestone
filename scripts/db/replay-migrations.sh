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
# Accept only simple single-host disposable database URIs. A substring check
# can be fooled by query parameters, multiple hosts or libpq service defaults.
local_url_re='^postgres(ql)?://[A-Za-z0-9_.-]+(:[A-Za-z0-9_.-]+)?@(127\.0\.0\.1|localhost|\[::1\]):[0-9]{1,5}/[A-Za-z0-9_.-]+$'
if [[ ! "$DATABASE_URL" =~ $local_url_re ]]; then
  echo 'refusing non-loopback or unsupported DATABASE_URL' >&2; exit 2
fi
# Pin the network address; libpq otherwise accepts PGHOSTADDR and service defaults.
unset PGSERVICE PGSERVICEFILE
case "${BASH_REMATCH[3]}" in
  '[::1]') export PGHOSTADDR=::1 ;;
  *) export PGHOSTADDR=127.0.0.1 ;;
esac

root="$(cd "$(dirname "$0")/../.." && pwd)"
psql_run() { psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

phase="${1:-all}"
case "$phase" in
  all|migrations|tests|concurrency) ;;
  *) echo 'invalid replay phase' >&2; exit 2 ;;
esac

if [[ "$phase" == all || "$phase" == migrations ]]; then
  for f in "$root"/supabase/tests/bootstrap/*.sql; do
    [[ -e "$f" ]] || continue
    echo "bootstrap  $(basename "$f")"
    psql_run --single-transaction -f "$f"
  done
  count=0
  for f in "$root"/supabase/migrations/*.sql; do
    if [[ "$(basename "$f")" == "20261226154308_corporate_intake_reconciliation.sql" ]]; then
      # Prove preservation and behavior against the actual pre-migration schema.
      echo "pre-migration Corporate intake rehearsal"
      psql_run -f "$root/supabase/tests/corporate_intake_reconciliation_rehearsal.sql"
    fi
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
  # The hosted diagnostic returns rows rather than raising on drift. Require all
  # 42 distinct gates to pass on the freshly replayed disposable database.
  if parity="$(psql_run --single-transaction -A -t -F '|' -f "$root/scripts/db/hosted-corporate-intake-schema-parity.sql")" &&
    printf '%s\n' "$parity" | awk -F '|' '
      NF != 2 || $1 == "" || $2 != "PASS" || seen[$1]++ { bad=1 }
      END { exit (bad || NR != 42) }
    '; then
    echo "pass       corporate intake schema parity (42 gates)"
    passed=$((passed + 1))
  else
    echo "FAIL       corporate intake schema parity"
    printf '%s\n' "${parity:-}" >&2
    failed=$((failed + 1))
  fi
  # Preflight includes effective privilege checks that RLS/policy checks alone
  # cannot establish (for example TRUNCATE, REFERENCES, and operator SELECT).
  if preflight="$(psql_run --single-transaction -A -t -F '|' -f "$root/scripts/db/hosted-corporate-intake-preflight.sql")" &&
    printf '%s\n' "$preflight" | awk -F '|' '
      NF != 2 || $1 == "" || $2 != "PASS" || seen[$1]++ { bad=1 }
      END { exit (bad || NR != 22) }
    '; then
    echo "pass       corporate intake release preflight (22 gates)"
    passed=$((passed + 1))
  else
    echo "FAIL       corporate intake release preflight"
    printf '%s\n' "${preflight:-}" >&2
    failed=$((failed + 1))
  fi
  echo "sql tests: $passed passed, $failed failed"
  [[ $failed -eq 0 ]]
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
