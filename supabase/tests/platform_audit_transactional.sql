-- Platform audit is append-only and written in the same transaction as the privileged
-- mutation: a failed audit write rolls the mutation back. Disposable database; rolled back.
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
  ('e3000000-0000-4000-8000-000000000001'),  -- admin
  ('e3000000-0000-4000-8000-000000000002'),  -- operator
  ('e3000000-0000-4000-8000-000000000003'),  -- grant target
  ('e3000000-0000-4000-8000-000000000004');  -- identity to be deleted
insert into public.platform_admins(user_id, role, active) values
  ('e3000000-0000-4000-8000-000000000001', 'admin', true),
  ('e3000000-0000-4000-8000-000000000002', 'operator', true);
insert into public.assessment_requests(id, name, email, message) values
  ('e3000000-0000-4000-8000-0000000000a1', 'Synthetic Co', 'synthetic@example.invalid', 'Synthetic assessment for audit tests');

-- 1. Grants: no API role can write, change or remove audit rows; internal helpers are not exposed.
do $$
declare r text; p text;
begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    foreach p in array array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE'] loop
      if has_table_privilege(r, 'public.platform_audit_events', p) then
        raise exception '% holds % on platform_audit_events', r, p;
      end if;
    end loop;
  end loop;
  if has_table_privilege('anon', 'public.platform_audit_events', 'SELECT')
    or has_table_privilege('authenticated', 'public.platform_audit_events', 'SELECT') then
    raise exception 'browser roles can read platform audit evidence';
  end if;
  if has_function_privilege('authenticated', 'private.append_platform_audit(text,text,text,jsonb)', 'EXECUTE') then
    raise exception 'authenticated can call the internal audit append';
  end if;
end;
$$;

set local role service_role;
select pg_temp.expect_error($s$insert into public.platform_audit_events(action, resource_type) values ('forged', 'test')$s$, '42501');
select pg_temp.expect_error($s$update public.platform_audit_events set action = 'rewritten'$s$, '42501');
select pg_temp.expect_error($s$delete from public.platform_audit_events$s$, '42501');
reset role;

-- 2. Trigger: even the table owner cannot update, delete or truncate audit rows.
insert into public.platform_audit_events(id, actor_user_id, action, resource_type)
values ('e3000000-0000-4000-8000-0000000000e1', 'e3000000-0000-4000-8000-000000000004', 'test.append_only', 'test');
select pg_temp.expect_error($s$update public.platform_audit_events set action = 'rewritten' where id = 'e3000000-0000-4000-8000-0000000000e1'$s$, '42501', 'platform_audit_events is append-only');
select pg_temp.expect_error($s$delete from public.platform_audit_events where id = 'e3000000-0000-4000-8000-0000000000e1'$s$, '42501', 'platform_audit_events is append-only');
select pg_temp.expect_error($s$truncate public.platform_audit_events$s$, '42501', 'platform_audit_events is append-only');

-- 3. Deleting an identity neither rewrites nor is blocked by its audit evidence.
delete from auth.users where id = 'e3000000-0000-4000-8000-000000000004';
do $$
begin
  if (select actor_user_id from public.platform_audit_events where id = 'e3000000-0000-4000-8000-0000000000e1')
     is distinct from 'e3000000-0000-4000-8000-000000000004' then
    raise exception 'identity deletion rewrote audit evidence';
  end if;
end;
$$;

-- 4. A failing audit write rolls back a role grant.
create function pg_temp.fail_audit() returns trigger language plpgsql as $$
begin
  if new.action like current_setting('qs_test.fail_action') then
    raise exception using errcode = 'QA002', message = 'injected audit failure';
  end if;
  return new;
end;
$$;
create trigger qs_test_fail_audit before insert on public.platform_audit_events
  for each row execute function pg_temp.fail_audit();
select set_config('qs_test.fail_action', 'platform.role.%', true);

set local role authenticated;
select pg_temp.as_user('e3000000-0000-4000-8000-000000000001', 'aal2');
select pg_temp.expect_error($s$select public.grant_platform_role('e3000000-0000-4000-8000-000000000003', 'operator', 'grant whose audit fails')$s$, 'QA002', 'injected audit failure');
reset role;
do $$
begin
  if exists (select 1 from public.platform_admins where user_id = 'e3000000-0000-4000-8000-000000000003') then
    raise exception 'role grant persisted although its audit write failed';
  end if;
end;
$$;

-- 5. A failing audit write rolls back an operator assessment decision.
select set_config('qs_test.fail_action', 'assessment.review.%', true);
set local role authenticated;
select pg_temp.as_user('e3000000-0000-4000-8000-000000000002', 'aal2');
select pg_temp.expect_error($s$select public.decide_assessment_review('e3000000-0000-4000-8000-0000000000a1', 'approved', 'note')$s$, 'QA002', 'injected audit failure');
reset role;
do $$
begin
  if (select assessment_status from public.assessment_requests where id = 'e3000000-0000-4000-8000-0000000000a1') <> 'human_review' then
    raise exception 'assessment decision persisted although its audit write failed';
  end if;
end;
$$;

-- 6. Without the injected failure the operator decision and its audit event commit together.
drop trigger qs_test_fail_audit on public.platform_audit_events;
set local role authenticated;
select pg_temp.as_user('e3000000-0000-4000-8000-000000000002', 'aal1');
select pg_temp.expect_error($s$select public.decide_assessment_review('e3000000-0000-4000-8000-0000000000a1', 'approved', 'note')$s$, '42501', 'platform_mfa_required');
select pg_temp.as_user('e3000000-0000-4000-8000-000000000002', 'aal2');
select (public.decide_assessment_review('e3000000-0000-4000-8000-0000000000a1', 'approved', 'Synthetic approval')).assessment_status;
reset role;
do $$
begin
  if (select assessment_status from public.assessment_requests where id = 'e3000000-0000-4000-8000-0000000000a1') <> 'approved' then
    raise exception 'operator decision did not persist';
  end if;
  if (select count(*) from public.platform_audit_events
      where action = 'assessment.review.approved' and resource_id = 'e3000000-0000-4000-8000-0000000000a1'
        and actor_user_id = 'e3000000-0000-4000-8000-000000000002' and actor_aal = 'aal2') <> 1 then
    raise exception 'operator decision audit event missing';
  end if;
end;
$$;

rollback;
\echo platform_audit_transactional: ok
