#!/usr/bin/env bash
set -euo pipefail
# Only an ephemeral, local Unix socket; never inherit a remote database target.
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGUSER PGPASSWORD PGPASSFILE PGSERVICE PGSERVICEFILE PGOPTIONS
bindir="$(pg_config --bindir)"
test -x "$bindir/initdb"
lab="$(mktemp -d)"
trap 'if [[ -d "$lab/data" ]]; then "$bindir/pg_ctl" -D "$lab/data" -m immediate -w stop >/dev/null 2>&1 || true; fi; rm -rf "$lab"' EXIT
chmod 700 "$lab"
"$bindir/initdb" --auth-local=trust --auth-host=reject --no-locale -D "$lab/data" >/dev/null
"$bindir/pg_ctl" -D "$lab/data" -l "$lab/postgres.log" -o "-h '' -k $lab" -w start
export PGHOST="$lab" PGDATABASE=qs_intake_fixture PGOPTIONS="-c qs.intake_lab=synthetic-only"
"$bindir/createdb" qs_intake_fixture
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
"$bindir/psql" -X -v ON_ERROR_STOP=1 -f "$here/fixture.sql" -f "$here/candidate.sql" -f "$here/verify.sql" -f "$here/review.sql"
# Separate database sessions; never use hosted credentials or a shared cluster.
python3 "$here/concurrency.py"
