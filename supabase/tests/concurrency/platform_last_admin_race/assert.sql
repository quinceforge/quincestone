do $$
declare active_admins int; deactivations int;
begin
  select count(*) into active_admins from public.platform_admins
  where user_id in ('c3a00000-0000-4000-8000-000000000001', 'c3a00000-0000-4000-8000-000000000002')
    and role = 'admin' and active;
  if active_admins <> 1 then
    raise exception 'expected exactly 1 active administrator after the race, found %', active_admins;
  end if;
  select count(*) into deactivations from public.platform_audit_events
  where action = 'platform.role.deactivate'
    and resource_id in ('c3a00000-0000-4000-8000-000000000001', 'c3a00000-0000-4000-8000-000000000002');
  if deactivations <> 1 then
    raise exception 'expected exactly 1 audited deactivation, found %', deactivations;
  end if;
end $$;
