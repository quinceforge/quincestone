-- Initial platform administrator bootstrap. NOT a migration; never run by CI or deploys.
--
-- For a database operator with direct access to the canonical `quincestone` project, once,
-- when no active platform administrator exists. Every later grant uses
-- public.grant_platform_role from an aal2 administrator session in Quincestone Admin.
-- Procedure, approvals and evidence: docs/reference-engineering/admin-authority.md.
--
--   psql "$QUINCESTONE_DIRECT_DB_URL" -X -v ON_ERROR_STOP=1 \
--     -v target_email='person@quincestone.com' \
--     -v reason='Initial platform administrator approved by <approver>' \
--     -v change_ref='<approval record id>' \
--     -f scripts/db/bootstrap-platform-admin.sql
--
-- The change is one atomic statement. It refuses unless:
--   * no active platform administrator exists (serialised with the last-admin lock);
--   * exactly one non-deleted, non-anonymous, unbanned auth identity has that email,
--     and the email is confirmed;
--   * that identity has a verified TOTP factor (enrolled at Admin /mfa beforehand);
--   * reason (8 to 400 characters) and change_ref are provided.
-- The platform_admins audit trigger records the grant in platform_audit_events in the
-- same transaction, with channel bootstrap, the reason, the change reference and the
-- database session user.

\if :{?target_email} \else \set target_email '' \endif
\if :{?reason} \else \set reason '' \endif
\if :{?change_ref} \else \set change_ref '' \endif

select set_config('quincestone.bootstrap_email', :'target_email', false) is not null as inputs_loaded,
       set_config('quincestone.bootstrap_reason', :'reason', false) is not null as reason_loaded,
       set_config('quincestone.bootstrap_change_ref', :'change_ref', false) is not null as change_ref_loaded,
       set_config('quincestone.bootstrap_audit_id', '', false) is not null as evidence_reset;

do $$
declare
  target_email text := lower(btrim(coalesce(current_setting('quincestone.bootstrap_email', true), '')));
  reason text := btrim(coalesce(current_setting('quincestone.bootstrap_reason', true), ''));
  change_ref text := btrim(coalesce(current_setting('quincestone.bootstrap_change_ref', true), ''));
  candidates uuid[];
  target auth.users%rowtype;
  event_id uuid;
begin
  if target_email = '' or change_ref = '' or char_length(reason) not between 8 and 400 then
    raise exception 'bootstrap refused: target_email, reason (8 to 400 characters) and change_ref are required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('quincestone.platform_admins.last_admin', 0));
  if exists (select 1 from public.platform_admins pa where pa.role = 'admin' and pa.active) then
    raise exception 'bootstrap refused: an active platform administrator already exists; use public.grant_platform_role from an aal2 administrator session';
  end if;

  select array_agg(u.id) into candidates
  from auth.users u
  where lower(u.email) = target_email and u.deleted_at is null;
  if coalesce(cardinality(candidates), 0) <> 1 then
    raise exception 'bootstrap refused: expected exactly one active identity for that email, found %', coalesce(cardinality(candidates), 0);
  end if;

  select * into target from auth.users u where u.id = candidates[1];
  if target.email_confirmed_at is null then
    raise exception 'bootstrap refused: the identity email is not confirmed';
  end if;
  if coalesce(target.is_anonymous, false) then
    raise exception 'bootstrap refused: anonymous identities cannot hold platform authority';
  end if;
  if target.banned_until is not null and target.banned_until > now() then
    raise exception 'bootstrap refused: the identity is banned';
  end if;
  if not exists (
    select 1 from auth.mfa_factors f
    where f.user_id = target.id and f.factor_type = 'totp' and f.status = 'verified'
  ) then
    raise exception 'bootstrap refused: the identity has no verified TOTP factor; enrol at Quincestone Admin /mfa first';
  end if;

  perform set_config('quincestone.platform_role_reason', format('%s [change %s]', reason, change_ref), true);
  perform set_config('quincestone.platform_role_channel', 'bootstrap:scripts/db/bootstrap-platform-admin.sql', true);
  perform set_config('quincestone.platform_role_audit_id', '', true);

  insert into public.platform_admins as pa (user_id, role, active)
  values (target.id, 'admin', true)
  on conflict (user_id) do update set role = 'admin', active = true;

  event_id := nullif(current_setting('quincestone.platform_role_audit_id', true), '')::uuid;
  if event_id is null then
    raise exception 'bootstrap aborted: no audit event was recorded';
  end if;

  perform set_config('quincestone.platform_role_reason', '', true);
  perform set_config('quincestone.platform_role_channel', '', true);
  perform set_config('quincestone.bootstrap_audit_id', event_id::text, false);
  raise notice 'platform administrator bootstrapped for identity %, audit event %', target.id, event_id;
end;
$$;

\if :ERROR
\echo 'Bootstrap refused. No platform role or audit event was written.'
\else
select e.id as audit_event_id, e.action, e.resource_id as user_id, e.metadata, e.db_session_user, e.created_at
from public.platform_audit_events e
where e.id = nullif(current_setting('quincestone.bootstrap_audit_id', true), '')::uuid;
\endif
