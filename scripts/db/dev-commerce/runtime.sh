#!/usr/bin/env bash
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "$(git rev-parse HEAD)" == "$SOURCE_SHA" ]] || exit 2
[[ "$DATABASE_URL" == postgresql://postgres:postgres@127.0.0.1:54322/postgres ]] || exit 2
local_config="$(cd "$RUNNER_TEMP/qs021" && supabase status -o env)"
local_setting() {
  printf '%s\n' "$local_config" | sed -n "s/^$1=\"\\(.*\\)\"$/\\1/p"
}
[[ "$(local_setting API_URL)" == http://127.0.0.1:54321 ]] || exit 2
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
export SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL"
NEXT_PUBLIC_SUPABASE_ANON_KEY="$(local_setting ANON_KEY)"
SUPABASE_SERVICE_ROLE_KEY="$(local_setting SERVICE_ROLE_KEY)"
unset local_config
test -n "$NEXT_PUBLIC_SUPABASE_ANON_KEY" && test -n "$SUPABASE_SERVICE_ROLE_KEY" || exit 2
export NEXT_PUBLIC_SUPABASE_ANON_KEY
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$NEXT_PUBLIC_SUPABASE_ANON_KEY"
pnpm --filter @quincestone/admin build
pnpm --filter @quincestone/shop build
export SUPABASE_SERVICE_ROLE_KEY
pnpm --filter @quincestone/shop exec next start -H 127.0.0.1 -p 4110 &
shop=$!
pnpm --filter @quincestone/admin exec next start -H 127.0.0.1 -p 4111 &
admin=$!
trap 'kill "$shop" "$admin" 2>/dev/null || true' EXIT
timeout -k 5 150 node --experimental-strip-types scripts/db/commerce-lifecycle.mjs --protected
