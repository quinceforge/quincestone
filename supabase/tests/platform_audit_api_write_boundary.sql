-- Disposable database only; all fixtures and probes roll back.
begin;

do $$
declare
  api_role text;
begin
  foreach api_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(api_role, 'public.platform_audit_events',
        'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
      or has_any_column_privilege(api_role, 'public.platform_audit_events',
        'INSERT,UPDATE,REFERENCES') then
      raise exception 'Direct audit mutation privilege for %', api_role;
    end if;
    if api_role <> 'service_role' and
      (has_table_privilege(api_role, 'public.platform_audit_events', 'SELECT')
       or has_any_column_privilege(api_role, 'public.platform_audit_events', 'SELECT')) then
      raise exception 'Unexpected browser audit read privilege for %', api_role;
    end if;
  end loop;
  if not (select relrowsecurity from pg_class where oid='public.platform_audit_events'::regclass) then
    raise exception 'Audit RLS missing';
  end if;
end $$;

insert into auth.users(id) values
  ('d1000000-0000-4000-8000-000000000001'),
  ('d1000000-0000-4000-8000-000000000002'),
  ('d1000000-0000-4000-8000-000000000003');
insert into public.platform_admins(user_id,role,active) values
  ('d1000000-0000-4000-8000-000000000001','admin',true),
  ('d1000000-0000-4000-8000-000000000002','operator',true);

-- Exercise the existing administrator RPC with actor binding; no direct DML.
set local role authenticated;
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',true);
do $$
begin
  if public.record_platform_audit(auth.uid(),'fixture.audit.command','fixture','audit-boundary','{"fixture":true}') is null then
    raise exception 'Authorized administrator audit command failed';
  end if;
  begin
    perform public.record_platform_audit('d1000000-0000-4000-8000-000000000002','fixture.audit.forged','fixture');
    raise exception 'Administrator actor spoof accepted';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Existing fixed-action operator appends must still succeed; generic audit is admin-only.
set local role authenticated;
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000002',true);
do $$
begin
  if char_length(public.issue_discovery_pilot_invite('audit-boundary@example.invalid',true)) is distinct from 64 then
    raise exception 'Authorized operator discovery invitation failed';
  end if;
  begin
    perform public.record_platform_audit(auth.uid(),'fixture.audit.operator_forged','fixture');
    raise exception 'Operator arbitrary audit accepted';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Strong direct denied checks, rather than relying on zero matching RLS rows.
-- Probe with the same existing row and an administrator JWT, including the
-- service_role BYPASSRLS role. Unexpected successful commands fail the fixture.
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',true);
do $$
declare
  api_role text;
  statement text;
  existing_action text := 'fixture.audit.command';
begin
  foreach api_role in array array['anon','authenticated','service_role'] loop
    execute format('set local role %I', api_role);
    foreach statement in array array[
      'insert into public.platform_audit_events(action,resource_type) values (''fixture.audit.direct'',''fixture'')',
      'update public.platform_audit_events set metadata=''{}'' where action=''fixture.audit.command''',
      'delete from public.platform_audit_events where action=''fixture.audit.command''',
      'truncate table public.platform_audit_events'
    ] loop
      begin
        execute statement;
        raise exception 'Direct audit command unexpectedly succeeded for %: %',api_role,statement;
      exception when insufficient_privilege then null;
      end;
    end loop;
    if api_role <> 'service_role' then
      begin
        perform action from public.platform_audit_events where action=existing_action;
        raise exception 'Browser role % read audit table directly',api_role;
      exception when insufficient_privilege then null;
      end;
    elsif has_table_privilege('service_role','public.platform_audit_events','SELECT') then
      if (select count(*) from public.platform_audit_events where action=existing_action) <> 1 then
        raise exception 'Configured service-role audit read failed';
      end if;
    end if;
    execute 'reset role';
  end loop;
end $$;

do $$
begin
  if (select count(*) from public.platform_audit_events
      where actor_user_id='d1000000-0000-4000-8000-000000000001'
        and action='fixture.audit.command' and metadata='{"fixture":true}'::jsonb) <> 1 then
    raise exception 'Authorized administrator audit record missing or changed';
  end if;
  if (select count(*) from public.platform_audit_events
    where actor_user_id='d1000000-0000-4000-8000-000000000002'
      and action='discovery.invite.issued' and resource_type='discovery_pilot_invite') <> 1 then
    raise exception 'Fixed-action discovery audit record missing';
  end if;
  if exists(select 1 from public.platform_audit_events
    where action in ('fixture.audit.forged','fixture.audit.operator_forged','fixture.audit.direct')) then
    raise exception 'Unauthorized audit record exists';
  end if;
end $$;

-- Preserve compatibility with existing actor deletion/anonymization behavior.
-- This does NOT claim immutable owner-level retention.
insert into public.platform_audit_events(actor_user_id,action,resource_type)
  values ('d1000000-0000-4000-8000-000000000003','fixture.audit.deleted_actor','fixture');
delete from auth.users where id='d1000000-0000-4000-8000-000000000003';
do $$
begin
  if not exists(select 1 from public.platform_audit_events
    where action='fixture.audit.deleted_actor' and actor_user_id is null) then
    raise exception 'Existing actor removal behavior changed';
  end if;
end $$;

rollback;
