-- Initial administrator bootstrap script (scripts/db/bootstrap-platform-admin.sql).
-- Runs the real script through psql against synthetic identities. Disposable database;
-- everything is rolled back.
\set ON_ERROR_STOP on
begin;

insert into auth.users(id, email, email_confirmed_at) values
  ('e5000000-0000-4000-8000-000000000001', 'bootstrap-ok@example.invalid', now()),
  ('e5000000-0000-4000-8000-000000000002', 'bootstrap-nofactor@example.invalid', now()),
  ('e5000000-0000-4000-8000-000000000003', 'bootstrap-unconfirmed@example.invalid', null),
  ('e5000000-0000-4000-8000-000000000004', 'bootstrap-unverified@example.invalid', now()),
  ('e5000000-0000-4000-8000-000000000005', 'bootstrap-second@example.invalid', now());
insert into auth.mfa_factors(id, user_id, friendly_name, factor_type, status, created_at, updated_at) values
  ('e5000000-0000-4000-8000-0000000000f1', 'e5000000-0000-4000-8000-000000000001', 'test totp', 'totp', 'verified', now(), now()),
  ('e5000000-0000-4000-8000-0000000000f3', 'e5000000-0000-4000-8000-000000000003', 'test totp', 'totp', 'verified', now(), now()),
  ('e5000000-0000-4000-8000-0000000000f4', 'e5000000-0000-4000-8000-000000000004', 'test totp', 'totp', 'unverified', now(), now()),
  ('e5000000-0000-4000-8000-0000000000f5', 'e5000000-0000-4000-8000-000000000005', 'test totp', 'totp', 'verified', now(), now());

do $$
begin
  if exists (select 1 from public.platform_admins where role = 'admin' and active) then
    raise exception 'precondition: the migration history must not seed an administrator';
  end if;
end;
$$;

-- Refused: unknown email.
savepoint before_attempt;
\set ON_ERROR_STOP off
\set target_email 'nobody@example.invalid'
\set reason 'Initial administrator for test'
\set change_ref 'TEST-1'
\ir ../../scripts/db/bootstrap-platform-admin.sql
\set ON_ERROR_STOP on
rollback to savepoint before_attempt;
select position('expected exactly one active identity' in :'LAST_ERROR_MESSAGE') > 0 as refused \gset
\if :refused
\else
do $$ begin raise exception 'bootstrap was not refused for: unknown email'; end $$;
\endif

-- Refused: unconfirmed email.
savepoint before_attempt;
\set ON_ERROR_STOP off
\set target_email 'bootstrap-unconfirmed@example.invalid'
\set reason 'Initial administrator for test'
\set change_ref 'TEST-1'
\ir ../../scripts/db/bootstrap-platform-admin.sql
\set ON_ERROR_STOP on
rollback to savepoint before_attempt;
select position('email is not confirmed' in :'LAST_ERROR_MESSAGE') > 0 as refused \gset
\if :refused
\else
do $$ begin raise exception 'bootstrap was not refused for: unconfirmed email'; end $$;
\endif

-- Refused: no verified TOTP factor.
savepoint before_attempt;
\set ON_ERROR_STOP off
\set target_email 'bootstrap-nofactor@example.invalid'
\set reason 'Initial administrator for test'
\set change_ref 'TEST-1'
\ir ../../scripts/db/bootstrap-platform-admin.sql
\set ON_ERROR_STOP on
rollback to savepoint before_attempt;
select position('no verified TOTP factor' in :'LAST_ERROR_MESSAGE') > 0 as refused \gset
\if :refused
\else
do $$ begin raise exception 'bootstrap was not refused for: no verified TOTP factor'; end $$;
\endif

-- Refused: unverified TOTP factor only.
savepoint before_attempt;
\set ON_ERROR_STOP off
\set target_email 'bootstrap-unverified@example.invalid'
\set reason 'Initial administrator for test'
\set change_ref 'TEST-1'
\ir ../../scripts/db/bootstrap-platform-admin.sql
\set ON_ERROR_STOP on
rollback to savepoint before_attempt;
select position('no verified TOTP factor' in :'LAST_ERROR_MESSAGE') > 0 as refused \gset
\if :refused
\else
do $$ begin raise exception 'bootstrap was not refused for: unverified TOTP factor only'; end $$;
\endif

-- Refused: missing change reference.
savepoint before_attempt;
\set ON_ERROR_STOP off
\set target_email 'bootstrap-ok@example.invalid'
\set reason 'Initial administrator for test'
\set change_ref ''
\ir ../../scripts/db/bootstrap-platform-admin.sql
\set ON_ERROR_STOP on
rollback to savepoint before_attempt;
select position('change_ref are required' in :'LAST_ERROR_MESSAGE') > 0 as refused \gset
\if :refused
\else
do $$ begin raise exception 'bootstrap was not refused for: missing change reference'; end $$;
\endif

-- Refused: reason too short.
savepoint before_attempt;
\set ON_ERROR_STOP off
\set target_email 'bootstrap-ok@example.invalid'
\set reason 'short'
\set change_ref 'TEST-1'
\ir ../../scripts/db/bootstrap-platform-admin.sql
\set ON_ERROR_STOP on
rollback to savepoint before_attempt;
select position('change_ref are required' in :'LAST_ERROR_MESSAGE') > 0 as refused \gset
\if :refused
\else
do $$ begin raise exception 'bootstrap was not refused for: reason too short'; end $$;
\endif

-- Accepted: confirmed identity with a verified TOTP factor and no active administrator.
\set target_email 'Bootstrap-OK@example.invalid'
\set reason 'Initial administrator for test'
\set change_ref 'TEST-42'
\ir ../../scripts/db/bootstrap-platform-admin.sql
do $$
declare e record;
begin
  if not exists (select 1 from public.platform_admins
                 where user_id = 'e5000000-0000-4000-8000-000000000001' and role = 'admin' and active) then
    raise exception 'bootstrap did not create the administrator';
  end if;
  select * into e from public.platform_audit_events where id = current_setting('quincestone.bootstrap_audit_id')::uuid;
  if e.action <> 'platform.role.grant' or e.resource_id <> 'e5000000-0000-4000-8000-000000000001'
    or e.actor_user_id is not null or e.db_session_user <> session_user
    or e.metadata ->> 'channel' <> 'bootstrap:scripts/db/bootstrap-platform-admin.sql'
    or e.metadata ->> 'reason' <> 'Initial administrator for test [change TEST-42]' then
    raise exception 'bootstrap audit event incomplete: %', row_to_json(e);
  end if;
  if (select count(*) from public.platform_admins) <> 1 then
    raise exception 'refused attempts left platform roles behind';
  end if;
end;
$$;

-- Refused: an active administrator already exists.
savepoint before_attempt;
\set ON_ERROR_STOP off
\set target_email 'bootstrap-second@example.invalid'
\set reason 'Second bootstrap attempt'
\set change_ref 'TEST-43'
\ir ../../scripts/db/bootstrap-platform-admin.sql
\set ON_ERROR_STOP on
rollback to savepoint before_attempt;
select position('an active platform administrator already exists' in :'LAST_ERROR_MESSAGE') > 0 as refused \gset
\if :refused
\else
do $$ begin raise exception 'bootstrap was not refused for: an active administrator already exists'; end $$;
\endif

do $$
begin
  if exists (select 1 from public.platform_admins where user_id = 'e5000000-0000-4000-8000-000000000005') then
    raise exception 'second bootstrap created an administrator';
  end if;
end;
$$;

rollback;
\echo platform_admin_bootstrap: ok
