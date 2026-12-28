#!/usr/bin/env bash
# CI only. Local PostgREST uses ephemeral credentials with no hosted project access.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${DATABASE_URL:-}" == postgresql://postgres:postgres@127.0.0.1:54322/postgres ]] || exit 2
docker pull postgrest/postgrest:v12.2.3
password="$(openssl rand -hex 24)"
export PGRST_JWT_SECRET="$(openssl rand -hex 32)"
export PGRST_DB_URI="postgresql://qs_ci_gateway:$password@127.0.0.1:54322/postgres"
psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 <<SQL
create role qs_ci_gateway login noinherit password '$password';
grant anon, authenticated, service_role to qs_ci_gateway;
SQL
container="$(docker run -d --rm --network host --cap-drop=ALL --security-opt=no-new-privileges \
  -e PGRST_DB_URI -e PGRST_JWT_SECRET -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon \
  -e PGRST_SERVER_HOST=127.0.0.1 -e PGRST_SERVER_PORT=54180 postgrest/postgrest:v12.2.3)"
trap 'docker stop "$container" >/dev/null 2>&1 || true' EXIT
unset password PGRST_DB_URI
curl -fsS --retry 15 --retry-delay 2 --retry-connrefused --max-time 5 \
  'http://127.0.0.1:54180/commerce_catalog?select=slug&limit=0' >/dev/null
node --experimental-strip-types scripts/db/commerce-lifecycle.mjs
