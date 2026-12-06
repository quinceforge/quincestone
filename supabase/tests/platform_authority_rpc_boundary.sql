-- Disposable database only. Synthetic auth users and platform role fixtures, rolled back.
-- Ported from the PGlite fixture in #159 to the local Supabase harness: real API roles,
-- request.jwt.claims as PostgREST sets it, and the aal claim required since
-- 20261207040000_platform_session_assurance.sql.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values
  ('f1000000-0000-4000-8000-000000000001'),
  ('f1000000-0000-4000-8000-000000000002'),
  ('f1000000-0000-4000-8000-000000000003'),
  ('f1000000-0000-4000-8000-000000000004');
insert into public.platform_admins(user_id, role, active) values
  ('f1000000-0000-4000-8000-000000000001', 'admin', true),
  ('f1000000-0000-4000-8000-000000000002', 'operator', true),
  ('f1000000-0000-4000-8000-000000000003', 'admin', false);

do $$
begin
  if has_function_privilege('anon', 'public.is_platform_admin(uuid)', 'EXECUTE')
    or has_function_privilege('anon', 'public.is_platform_operator(uuid)', 'EXECUTE')
    or has_function_privilege('anon', 'public.record_platform_audit(uuid,text,text,text,jsonb)', 'EXECUTE')
    or has_function_privilege('anon', 'public.platform_session_authority()', 'EXECUTE') then
    raise exception 'Anonymous role must not execute authority RPCs';
  end if;
  if has_table_privilege('authenticated', 'public.platform_admins', 'INSERT')
    or has_table_privilege('authenticated', 'public.platform_admins', 'UPDATE')
    or has_table_privilege('authenticated', 'public.platform_audit_events', 'INSERT') then
    raise exception 'Unexpected direct write privilege';
  end if;
end;
$$;

set local role authenticated;

-- Active administrator, aal2.
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}', true);
do $$
begin
  if public.is_platform_admin(auth.uid()) is distinct from true or public.is_platform_operator(auth.uid()) is distinct from true then
    raise exception 'Active administrator denied';
  end if;
  if public.is_platform_operator('f1000000-0000-4000-8000-000000000002') is distinct from false
     or public.is_platform_admin(null) is distinct from false then
    raise exception 'Cross-user role query or null target allowed';
  end if;
  perform public.record_platform_audit(auth.uid(), 'test.platform.authority', 'test', null, '{}'::jsonb);
  begin
    perform public.record_platform_audit('f1000000-0000-4000-8000-000000000002', 'test.forged', 'test');
    raise exception 'Forged audit accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- Same administrator, password-only session (aal1): no authority, no audit.
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}', true);
do $$
begin
  if public.is_platform_admin(auth.uid()) is distinct from false or public.is_platform_operator(auth.uid()) is distinct from false then
    raise exception 'aal1 administrator session granted authority';
  end if;
  begin
    perform public.record_platform_audit(auth.uid(), 'test.aal1.audit', 'test');
    raise exception 'aal1 audit accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- Operator, aal2.
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}', true);
do $$
begin
  if public.is_platform_admin(auth.uid()) is distinct from false or public.is_platform_operator(auth.uid()) is distinct from true then
    raise exception 'Operator role boundary failed';
  end if;
  begin
    perform public.record_platform_audit(auth.uid(), 'test.operator.forged', 'test');
    raise exception 'Operator audit accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- Inactive administrator, aal2.
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}', true);
do $$
begin
  if public.is_platform_admin(auth.uid()) is distinct from false or public.is_platform_operator(auth.uid()) is distinct from false then
    raise exception 'Inactive administrator allowed';
  end if;
end;
$$;

-- Ordinary identity, aal2.
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}', true);
do $$
begin
  if public.is_platform_admin(auth.uid()) is distinct from false or public.is_platform_operator(auth.uid()) is distinct from false then
    raise exception 'Ordinary identity allowed';
  end if;
  begin
    perform public.record_platform_audit(auth.uid(), 'test.user.forged', 'test');
    raise exception 'Ordinary identity audit accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- No identity.
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
do $$
begin
  if public.is_platform_admin('f1000000-0000-4000-8000-000000000001') is distinct from false
    or public.is_platform_operator('f1000000-0000-4000-8000-000000000001') is distinct from false then
    raise exception 'Unauthenticated role check allowed';
  end if;
end;
$$;
reset role;

do $$
begin
  if (select count(*) from public.platform_audit_events where action = 'test.platform.authority' and actor_user_id = 'f1000000-0000-4000-8000-000000000001' and actor_aal = 'aal2') <> 1 then
    raise exception 'Expected exactly one authorized aal2 audit record';
  end if;
  if exists(select 1 from public.platform_audit_events where action in ('test.forged','test.operator.forged','test.user.forged','test.aal1.audit')) then
    raise exception 'Unauthorized audit record exists';
  end if;
end;
$$;
rollback;
\echo platform_authority_rpc_boundary: ok
