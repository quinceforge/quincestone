-- Run the same synthetic discovery lifecycle in the disposable migration-replay
-- database. The runner uses psql -X -v ON_ERROR_STOP=1 on a loopback target.
-- Keep the hosted Dev and CI assertions in one canonical source.
\ir ../../scripts/db/hosted-discovery-invite-review-behavior.sql

-- The included script rolls back. Verify that no test authority or data remains.
do $$
begin
  if exists (select 1 from auth.users where id in
    ('e7350000-0000-4000-8000-000000000001','e7350000-0000-4000-8000-000000000002'))
    or exists (select 1 from public.platform_admins where user_id='e7350000-0000-4000-8000-000000000001')
    or exists (select 1 from private.discovery_pilot_invites where issued_by='e7350000-0000-4000-8000-000000000001')
    or exists (select 1 from public.assessment_requests where id in
      ('e7350000-0000-4000-8000-000000000011','e7350000-0000-4000-8000-000000000012'))
    or exists (select 1 from public.platform_audit_events where actor_user_id='e7350000-0000-4000-8000-000000000001')
  then
    raise exception 'discovery lifecycle regression left persistent fixtures';
  end if;
end $$;
select 'discovery_invite_review_rollback_passed' as verdict;
