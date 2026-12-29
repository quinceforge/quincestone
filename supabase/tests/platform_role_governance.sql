-- Privilege protection for platform roles. Disposable database only; rolled back.
-- Real API roles with request.jwt.claims as PostgREST sets them.
\set ON_ERROR_STOP on
begin;

create function pg_temp.expect_error(stmt text, expected_state text, expected_message text default null)
returns void language plpgsql as $$
begin
  execute stmt;
  raise exception using errcode = 'QA001', message = format('expected %s %s, statement succeeded: %s', expected_state, coalesce(expected_message, ''), stmt);
exception when others then
  if sqlstate = 'QA001' then raise; end if;
  if sqlstate <> expected_state or (expected_message is not null and sqlerrm <> expected_message) then
    raise exception 'expected % %, got % %: %', expected_state, coalesce(expected_message, ''), sqlstate, sqlerrm, stmt;
  end if;
end;
$$;

create function pg_temp.as_user(sub text, aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated', 'aal', aal)::text, true);
$$;

insert into auth.users(id) values
  ('e2000000-0000-4000-8000-000000000001'),  -- admin A
  ('e2000000-0000-4000-8000-000000000002'),  -- operator
  ('e2000000-0000-4000-8000-000000000003'),  -- ordinary identity
  ('e2000000-0000-4000-8000-000000000004'),  -- grant target
  ('e2000000-0000-4000-8000-000000000005');  -- admin B
insert into public.platform_admins(user_id, role, active) values
  ('e2000000-0000-4000-8000-000000000001', 'admin', true),
  ('e2000000-0000-4000-8000-000000000002', 'operator', true);

-- 1. No API role can write platform roles directly; anon cannot reach the role RPCs.
do $$
declare r text; p text;
begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    foreach p in array array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE'] loop
      if has_table_privilege(r, 'public.platform_admins', p) then
        raise exception '% holds % on platform_admins', r, p;
      end if;
    end loop;
  end loop;
  if has_function_privilege('anon', 'public.grant_platform_role(uuid,text,text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.revoke_platform_role(uuid,text)', 'EXECUTE') then
    raise exception 'anon can execute role RPCs';
  end if;
  if has_function_privilege('authenticated', 'private.require_platform_session(text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'private.active_platform_role(uuid)', 'EXECUTE') then
    raise exception 'authenticated can execute internal authority helpers';
  end if;
end;
$$;

set local role service_role;
select pg_temp.expect_error($s$insert into public.platform_admins(user_id, role) values ('e2000000-0000-4000-8000-000000000003', 'admin')$s$, '42501');
select pg_temp.expect_error($s$update public.platform_admins set role = 'admin'$s$, '42501');
reset role;

set local role authenticated;

-- 2. An ordinary identity cannot grant itself or anyone else, even with MFA.
select pg_temp.as_user('e2000000-0000-4000-8000-000000000003', 'aal2');
select pg_temp.expect_error($s$insert into public.platform_admins(user_id, role) values ('e2000000-0000-4000-8000-000000000003', 'admin')$s$, '42501');
select pg_temp.expect_error($s$select public.grant_platform_role('e2000000-0000-4000-8000-000000000003', 'admin', 'self escalation attempt')$s$, '42501', 'platform_authority_required');
select pg_temp.expect_error($s$select public.grant_platform_role('e2000000-0000-4000-8000-000000000004', 'operator', 'grant by ordinary identity')$s$, '42501', 'platform_authority_required');

-- 3. An operator cannot change roles: not its own, not others'.
select pg_temp.as_user('e2000000-0000-4000-8000-000000000002', 'aal2');
select pg_temp.expect_error($s$select public.grant_platform_role('e2000000-0000-4000-8000-000000000002', 'admin', 'operator self promotion')$s$, '42501', 'platform_authority_required');
select pg_temp.expect_error($s$select public.grant_platform_role('e2000000-0000-4000-8000-000000000004', 'operator', 'operator granting operator')$s$, '42501', 'platform_authority_required');
select pg_temp.expect_error($s$select public.revoke_platform_role('e2000000-0000-4000-8000-000000000001', 'operator removing admin')$s$, '42501', 'platform_authority_required');

-- 4. An administrator without MFA (aal1) or with no aal claim cannot change roles.
select pg_temp.as_user('e2000000-0000-4000-8000-000000000001', 'aal1');
select pg_temp.expect_error($s$select public.grant_platform_role('e2000000-0000-4000-8000-000000000004', 'operator', 'grant from password session')$s$, '42501', 'platform_mfa_required');
select set_config('request.jwt.claims', '{"sub":"e2000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select pg_temp.expect_error($s$select public.revoke_platform_role('e2000000-0000-4000-8000-000000000002', 'revoke without aal claim')$s$, '42501', 'platform_mfa_required');

-- 5. Administrator with MFA: input validation.
select pg_temp.as_user('e2000000-0000-4000-8000-000000000001', 'aal2');
select pg_temp.expect_error($s$select public.grant_platform_role('e2000000-0000-4000-8000-000000000004', 'operator', ' short ')$s$, '22023', 'platform_role_reason_required');
select pg_temp.expect_error($s$select public.grant_platform_role('e2000000-0000-4000-8000-000000000004', 'owner', 'invalid role name test')$s$, '22023', 'invalid_platform_role');
select pg_temp.expect_error($s$select public.grant_platform_role('e2000000-0000-4000-8000-0000000000ff', 'operator', 'identity does not exist')$s$, '22023', 'unknown_platform_identity');

-- 6. Administrator with MFA grants operator: role row and audit event in one transaction.
do $$
declare event_id uuid; again uuid;
begin
  event_id := public.grant_platform_role('e2000000-0000-4000-8000-000000000004', 'operator', 'Synthetic operator grant for test');
  if event_id is null then raise exception 'grant returned no audit event'; end if;
  again := public.grant_platform_role('e2000000-0000-4000-8000-000000000004', 'operator', 'Repeated grant is a no-op');
  if again is not null then raise exception 'no-op grant wrote an audit event'; end if;
  perform set_config('qs_test.grant_event', event_id::text, true);
end;
$$;

-- 7. The last active administrator cannot remove or demote itself.
select pg_temp.expect_error($s$select public.revoke_platform_role('e2000000-0000-4000-8000-000000000001', 'sole admin self removal')$s$, '23514', 'last_active_platform_admin');
select pg_temp.expect_error($s$select public.grant_platform_role('e2000000-0000-4000-8000-000000000001', 'operator', 'sole admin self demotion')$s$, '23514', 'last_active_platform_admin');

-- 8. With a second administrator, one may deactivate the other; the remaining one is protected.
select public.grant_platform_role('e2000000-0000-4000-8000-000000000005', 'admin', 'Second administrator for test') is not null as granted_b;
select pg_temp.as_user('e2000000-0000-4000-8000-000000000005', 'aal2');
select public.revoke_platform_role('e2000000-0000-4000-8000-000000000001', 'Admin B deactivates admin A') is not null as revoked_a;
select pg_temp.expect_error($s$select public.revoke_platform_role('e2000000-0000-4000-8000-000000000005', 'last admin B self removal')$s$, '23514', 'last_active_platform_admin');
-- The deactivated administrator lost authority immediately.
select pg_temp.as_user('e2000000-0000-4000-8000-000000000001', 'aal2');
select pg_temp.expect_error($s$select public.grant_platform_role('e2000000-0000-4000-8000-000000000001', 'admin', 'deactivated admin self restore')$s$, '42501', 'platform_authority_required');
reset role;
select set_config('request.jwt.claims', '', true);

-- 9. Direct SQL by the table owner cannot remove the last active administrator either.
select pg_temp.expect_error($s$update public.platform_admins set active = false where user_id = 'e2000000-0000-4000-8000-000000000005'$s$, '23514', 'last_active_platform_admin');
select pg_temp.expect_error($s$update public.platform_admins set role = 'operator' where user_id = 'e2000000-0000-4000-8000-000000000005'$s$, '23514', 'last_active_platform_admin');
select pg_temp.expect_error($s$delete from public.platform_admins$s$, '23514', 'last_active_platform_admin');
select pg_temp.expect_error($s$delete from auth.users where id = 'e2000000-0000-4000-8000-000000000005'$s$, '23514', 'last_active_platform_admin');

-- 10. Every change is audited, including a direct SQL change.
update public.platform_admins set role = 'admin' where user_id = 'e2000000-0000-4000-8000-000000000002';
do $$
declare e record;
begin
  select * into e from public.platform_audit_events where id = current_setting('qs_test.grant_event')::uuid;
  if e.action <> 'platform.role.grant' or e.resource_type <> 'platform_admin'
    or e.resource_id <> 'e2000000-0000-4000-8000-000000000004'
    or e.actor_user_id <> 'e2000000-0000-4000-8000-000000000001' or e.actor_aal <> 'aal2'
    or e.metadata ->> 'reason' <> 'Synthetic operator grant for test'
    or e.metadata ->> 'channel' <> 'rpc:grant_platform_role'
    or e.metadata #>> '{after,role}' <> 'operator' then
    raise exception 'grant audit event incomplete: %', row_to_json(e);
  end if;

  if (select count(*) from public.platform_audit_events
      where action = 'platform.role.deactivate' and resource_id = 'e2000000-0000-4000-8000-000000000001'
        and actor_user_id = 'e2000000-0000-4000-8000-000000000005'
        and metadata ->> 'channel' = 'rpc:revoke_platform_role') <> 1 then
    raise exception 'deactivation audit event missing';
  end if;

  select * into e from public.platform_audit_events
  where action = 'platform.role.change' and resource_id = 'e2000000-0000-4000-8000-000000000002';
  if not found or e.actor_user_id is not null or e.metadata ->> 'channel' <> 'direct_sql'
    or e.db_session_user <> session_user or e.metadata #>> '{before,role}' <> 'operator' then
    raise exception 'direct SQL change was not audited: %', row_to_json(e);
  end if;

  -- Rejected attempts left no role and no audit event behind.
  if exists (select 1 from public.platform_admins where user_id = 'e2000000-0000-4000-8000-000000000003') then
    raise exception 'ordinary identity acquired a platform role';
  end if;
  if (select count(*) from public.platform_audit_events where resource_id like 'e2000000-%') <> 6 then
    raise exception 'unexpected audit event count %', (select count(*) from public.platform_audit_events where resource_id like 'e2000000-%');
  end if;
end;
$$;

rollback;
\echo platform_role_governance: ok
