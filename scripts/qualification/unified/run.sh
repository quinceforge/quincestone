#!/usr/bin/env bash
# Selected real migrations, synthetic roles and workspace prerequisites only.
set -euo pipefail
cd "$(dirname "$0")/../../.."
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGUSER PGPASSWORD PGPASSFILE PGSERVICE PGSERVICEFILE PGOPTIONS
bin="$(pg_config --bindir)"
lab="$(mktemp -d)"
trap '"$bin/pg_ctl" -D "$lab/data" -m immediate -w stop >/dev/null 2>&1 || true; rm -rf -- "$lab"' EXIT
"$bin/initdb" --auth-local=trust --auth-host=reject --no-sync --no-locale -D "$lab/data" >/dev/null
"$bin/pg_ctl" -D "$lab/data" -l "$lab/postgres.log" -o "-h '' -k $lab" -w start
export PGHOST="$lab" PGDATABASE=qs_intake_fixture PGOPTIONS="-c qs.intake_lab=synthetic-only"
"$bin/createdb" qs_intake_fixture
run() { "$bin/psql" -Xq -v ON_ERROR_STOP=1 "$@"; }
run -f scripts/qualification/public-intake/fixture.sql
run <<'SQL'
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid
$$;
CREATE FUNCTION private.is_platform_admin(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
CREATE TABLE public.workspaces(id uuid PRIMARY KEY, name text, slug text, created_by uuid);
CREATE TABLE public.workspace_members(workspace_id uuid,user_id uuid,role text);
-- Mirror the workspace owner insert from 20260821162551 in this narrow fixture.
CREATE FUNCTION private.fixture_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN INSERT INTO public.workspace_members VALUES(NEW.id, NEW.created_by, 'owner'); RETURN NEW; END $$;
CREATE TRIGGER owner_created AFTER INSERT ON public.workspaces FOR EACH ROW EXECUTE FUNCTION private.fixture_owner();
CREATE SCHEMA extensions;
ALTER EXTENSION pgcrypto SET SCHEMA extensions;
SQL
for file in supabase/migrations/*_qde_3_1*.sql supabase/migrations/*_edge_discovery_invited_intake.sql supabase/migrations/20261231000*.sql supabase/tests/qde_*.sql; do
  echo "$file"
  run -f "$file"
done
run -f scripts/qualification/unified/intake.sql
