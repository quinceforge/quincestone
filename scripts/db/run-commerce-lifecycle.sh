#!/usr/bin/env bash
# CI only. Local PostgREST uses ephemeral credentials with no hosted project access.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${DATABASE_URL:-}" == postgresql://postgres:postgres@127.0.0.1:54322/postgres ]] || exit 2
password="$(openssl rand -hex 24)"
export PGRST_JWT_SECRET="$(openssl rand -hex 32)"
export PGRST_DB_URI="postgresql://qs_ci_gateway:$password@127.0.0.1:54322/postgres"
printf '::add-mask::%s\n' "$password" "$PGRST_JWT_SECRET"
psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 <<SQL
create role qs_ci_gateway login noinherit password '$password';
grant anon, authenticated, service_role to qs_ci_gateway;
SQL
# Distinguish DB authentication failure from a container/network startup failure.
gateway_user="$(PGPASSWORD="$password" PGCONNECT_TIMEOUT=5 psql -h 127.0.0.1 -p 54322 \
  -U qs_ci_gateway -d postgres -XAtq -v ON_ERROR_STOP=1 -c 'select current_user')"
[[ "$gateway_user" == qs_ci_gateway ]] || { echo "Disposable gateway identity mismatch" >&2; exit 1; }
container=""
cleanup() {
  if [[ -n "$container" ]]; then
    docker rm -f "$container" >/dev/null 2>&1 || true
    container=""
  fi
}
trap cleanup EXIT

diagnose_startup() {
  [[ -n "$container" ]] || return 0
  # Preserve an exited container until its bounded, redacted diagnostics are captured.
  docker inspect --format 'PostgREST status={{.State.Status}} exit={{.State.ExitCode}} oom={{.State.OOMKilled}}' "$container" >&2 || true
  local log line
  log="$(docker logs --tail 30 "$container" 2>&1 || true)"
  log=${log//"$password"/[redacted]}
  log=${log//"$PGRST_JWT_SECRET"/[redacted]}
  while IFS= read -r line; do printf 'PostgREST: %s\n' "$line" >&2; done <<< "$log"
}

ready=false
for attempt in 1 2; do
  echo "Starting isolated PostgREST (attempt $attempt of 2)"
  if container="$(docker run -d --network host --cap-drop=ALL --security-opt=no-new-privileges \
    -e PGRST_DB_URI -e PGRST_JWT_SECRET -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon \
    -e PGRST_SERVER_HOST=127.0.0.1 -e PGRST_SERVER_PORT=54180 postgrest/postgrest:v12.2.3)"; then
    for poll in {1..10}; do
      if [[ "$(docker inspect --format '{{.State.Running}}' "$container" 2>/dev/null || true)" != true ]]; then
        break
      fi
      if curl -fsS --connect-timeout 1 --max-time 1 \
        'http://127.0.0.1:54180/commerce_catalog?select=slug&limit=0' >/dev/null 2>&1; then
        ready=true
        break
      fi
      sleep 1
    done
    if [[ "$ready" == true ]]; then break; fi
    diagnose_startup
  fi
  cleanup
done
unset password PGRST_DB_URI
if [[ "$ready" != true ]]; then
  echo "Isolated PostgREST never became ready; commerce integration blocked." >&2
  exit 1
fi
echo "Isolated PostgREST ready; running signed commerce lifecycle."
# Do not retry application assertions or relax the governed test.
timeout -k 5 90 node --experimental-strip-types scripts/db/commerce-lifecycle.mjs
