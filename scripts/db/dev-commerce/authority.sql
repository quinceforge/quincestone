-- Run only against synthetic local records, before and after both transition paths.
begin;
do $links$
begin
  if (select count(*) from public.commerce_customers c join auth.users u on u.id=c.auth_user_id) <> 2
     or (select count(*) from public.commerce_customers c
          join public.platform_admins a on a.user_id=c.auth_user_id
          join public.platform_audit_events e on e.actor_user_id=a.user_id
          where a.active and a.role='admin' and e.action='qs020.review') <> 1
     or not exists (select 1 from public.platform_audit_events
                     where action='qs020.system' and actor_user_id is null) then
    raise exception 'Synthetic identity or audit link lost';
  end if;
end
$links$;

set local role authenticated;
set local "request.jwt.claim.sub" = 'f2000000-0000-4000-8000-000000000002';
do $shopper$
begin
  if auth.uid() is distinct from 'f2000000-0000-4000-8000-000000000002'::uuid
     or public.is_platform_admin(auth.uid()) is distinct from false
     or public.is_platform_operator(auth.uid()) is distinct from false
     or public.is_platform_admin('f2000000-0000-4000-8000-000000000001') is distinct from false then
    raise exception 'Customer gained platform authority or cross-user access';
  end if;
end
$shopper$;

set local "request.jwt.claim.sub" = 'f2000000-0000-4000-8000-000000000001';
do $reviewer$
begin
  if public.is_platform_admin(auth.uid()) is distinct from true
     or public.is_platform_operator(auth.uid()) is distinct from true then
    raise exception 'Active reviewer lost platform authority';
  end if;
end
$reviewer$;

-- Remove only the synthetic role inside this transaction. Keep the customer and JWT.
reset role;
update public.platform_admins set active=false where user_id=auth.uid();
set local role authenticated;
do $revoked$
begin
  if auth.uid() is distinct from 'f2000000-0000-4000-8000-000000000001'::uuid
     or public.is_platform_admin(auth.uid()) is distinct from false
     or public.is_platform_operator(auth.uid()) is distinct from false then
    raise exception 'Customer retained platform authority after role deactivation';
  end if;
end
$revoked$;
rollback;
