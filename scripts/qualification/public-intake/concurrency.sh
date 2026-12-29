#!/usr/bin/env bash
set -euo pipefail
# Invoked only by run.sh after a fresh disposable Unix-socket fixture.
: "${PGHOST:?}" "${PGDATABASE:?}" "${PGOPTIONS:?}"
[[ "$PGHOST" = /* && "$PGDATABASE" = qs_intake_fixture && "$PGOPTIONS" = '-c qs.intake_lab=synthetic-only' ]]
[[ -S "$PGHOST/.s.PGSQL.5432" ]]
psql_bin="$(pg_config --bindir)/psql"
sql() { "$psql_bin" -X -qAt -v ON_ERROR_STOP=1 "$@"; }
sql -c "DO \$\$ BEGIN IF current_database() <> 'qs_intake_fixture' OR current_setting('qs.intake_lab',true) IS DISTINCT FROM 'synthetic-only' THEN RAISE EXCEPTION 'disposable synthetic qualification database required'; END IF; END \$\$;"
work="$(mktemp -d "$PGHOST/concurrency.XXXXXX")"
trap 'rm -rf "$work"' EXIT
payload='{"name":"Concurrent Fixture","email":"concurrency@example.invalid","message":"Synthetic concurrent qualification","company_site":""}'
same=10000000-0000-4000-8000-000000000001
conflict=10000000-0000-4000-8000-000000000002
rollback=10000000-0000-4000-8000-000000000003
review=10000000-0000-4000-8000-000000000004
call_intake() {
  sql -c "SET ROLE service_role; SELECT public.submit_public_intake_v2('$1','contact_messages','$2'::jsonb);"
}
pids=()
for i in {1..8}; do
  call_intake "$same" "$payload" >"$work/same.$i" 2>"$work/same.$i.err" &
  pids+=("$!")
done
for pid in "${pids[@]}"; do wait "$pid"; done
for i in {1..8}; do [[ "$(cat "$work/same.$i")" = "$same" ]]; done
[[ "$(sql -c "SELECT count(*) FROM public.contact_messages WHERE id='$same';")" = 1 ]]
[[ "$(sql -c "SELECT count(*) FROM public.public_intake_lab_receipts WHERE request_id='$same';")" = 1 ]]

# Two distinct valid submissions cannot claim the same retry key.
call_intake "$conflict" "$payload" >"$work/conflict.1" 2>"$work/conflict.1.err" & a=$!
call_intake "$conflict" "${payload/Synthetic concurrent qualification/Different synthetic qualification}" >"$work/conflict.2" 2>"$work/conflict.2.err" & b=$!
success=0
for pid in "$a" "$b"; do if wait "$pid"; then success=$((success+1)); fi; done
[[ "$success" = 1 ]]
grep -q 'request conflict' "$work"/conflict.*.err
[[ "$(sql -c "SELECT count(*) FROM public.contact_messages WHERE id='$conflict';")" = 1 ]]
[[ "$(sql -c "SELECT count(*) FROM public.public_intake_lab_receipts WHERE request_id='$conflict';")" = 1 ]]

# A failure after receipt insertion must roll back the receipt as well.
sql -c "INSERT INTO public.contact_messages(id,name,email,message) VALUES ('$rollback','Existing fixture','existing@example.invalid','Synthetic prior record');"
if call_intake "$rollback" "$payload" >"$work/rollback" 2>"$work/rollback.err"; then
  echo 'unexpected success after target ID conflict' >&2; exit 1
fi
grep -q 'duplicate key' "$work/rollback.err"
[[ "$(sql -c "SELECT count(*) FROM public.public_intake_lab_receipts WHERE request_id='$rollback';")" = 0 ]]
[[ "$(sql -c "SELECT count(*) FROM public.contact_messages WHERE id='$rollback' AND email='existing@example.invalid';")" = 1 ]]

# Stay away from the minute boundary to avoid straddling fixed quota windows.
seconds="$(date +%S)"; if (( 10#$seconds > 45 )); then sleep "$((61-10#$seconds))"; fi
sql -c "TRUNCATE public.public_intake_lab_quota;"
window="$(sql -c "SELECT date_trunc('minute',now());")"
pids=()
for i in {1..12}; do
  sql -c "SET ROLE service_role; SELECT public.consume_public_intake_quota(repeat('c',64));" >"$work/email.$i" 2>"$work/email.$i.err" &
  pids+=("$!")
done
for pid in "${pids[@]}"; do wait "$pid"; done
[[ "$(sql -c "SELECT date_trunc('minute',now());")" = "$window" ]]
[[ "$(grep -l '^t$' "$work"/email.* | wc -l)" = 5 ]]
[[ "$(grep -l '^f$' "$work"/email.* | wc -l)" = 7 ]]
[[ "$(sql -c "SELECT used FROM public.public_intake_lab_quota WHERE bucket=repeat('c',64);")" = 5 ]]
# Seed the global bucket, then race the final eight available slots.
sql -c "UPDATE public.public_intake_lab_quota SET used=52 WHERE bucket='global';"
pids=()
for i in {1..12}; do
  sql -c "SET ROLE service_role; SELECT public.consume_public_intake_quota(lpad(to_hex($i),64,'0'));" >"$work/global.$i" 2>"$work/global.$i.err" &
  pids+=("$!")
done
for pid in "${pids[@]}"; do wait "$pid"; done
[[ "$(sql -c "SELECT date_trunc('minute',now());")" = "$window" ]]
[[ "$(grep -l '^t$' "$work"/global.* | wc -l)" = 8 ]]
[[ "$(grep -l '^f$' "$work"/global.* | wc -l)" = 4 ]]
[[ "$(sql -c "SELECT used FROM public.public_intake_lab_quota WHERE bucket='global';")" = 60 ]]

# A competing terminal review cannot overwrite the winning decision or append a second audit.
sql -c "INSERT INTO public.assessment_requests(id,name,email,message) VALUES ('$review','Review fixture','review@example.invalid','Synthetic review competition');"
review_call() {
  sql -c "SET ROLE authenticated; SELECT set_config('qs.fixture_actor','00000000-0000-4000-8000-000000000001',false); SELECT (public.decide_assessment_review('$review','$1','Synthetic competing review')).assessment_status;"
}
review_call approved >"$work/review.1" 2>"$work/review.1.err" & a=$!
review_call rejected >"$work/review.2" 2>"$work/review.2.err" & b=$!
success=0
for pid in "$a" "$b"; do if wait "$pid"; then success=$((success+1)); fi; done
[[ "$success" = 1 ]]
grep -q 'assessment unavailable' "$work"/review.*.err
[[ "$(sql -c "SELECT count(*) FROM private.fixture_audit a JOIN public.assessment_requests r ON a.resource_id=r.id WHERE r.id='$review' AND a.actor=r.reviewed_by AND a.action='assessment.review.'||r.assessment_status;")" = 1 ]]
[[ "$(sql -c "SELECT count(*) FROM private.fixture_audit WHERE resource_id='$review';")" = 1 ]]
echo 'PASS: concurrent same-key receipt, mismatched replay, receipt rollback, per-email/global quota and terminal review audit'
