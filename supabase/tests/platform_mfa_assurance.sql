-- Platform authority requires an aal2 (multi-factor) session in addition to an active role.
-- Disposable database; rolled back.
\set ON_ERROR_STOP on
begin;

create function pg_temp.as_user(sub text, aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated', 'aal', aal)::text, true);
$$;

create function pg_temp.check(label text, actual jsonb, expected jsonb) returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception '%: expected %, got %', label, expected, actual;
  end if;
end;
$$;

insert into auth.users(id) values
  ('e4000000-0000-4000-8000-000000000001'),  -- admin
  ('e4000000-0000-4000-8000-000000000002'),  -- operator
  ('e4000000-0000-4000-8000-000000000003');  -- ordinary identity
insert into public.platform_admins(user_id, role, active) values
  ('e4000000-0000-4000-8000-000000000001', 'admin', true),
  ('e4000000-0000-4000-8000-000000000002', 'operator', true);
insert into public.commerce_orders(id, email, billing_address, shipping_address, subtotal_amount, total_amount, currency, status) values
  ('e4000000-0000-4000-8000-0000000000a1', 'synthetic@example.invalid', '{}', '{}', 1000, 1000, 'EUR', 'pending_payment');

set local role authenticated;

-- 1. Caller-only authority status used by the Admin server to route to step-up.
select pg_temp.as_user('e4000000-0000-4000-8000-000000000001', 'aal1');
select pg_temp.check('admin aal1', public.platform_session_authority(), '{"role":"admin","aal":"aal1","admin":false,"operator":false}');
select pg_temp.as_user('e4000000-0000-4000-8000-000000000001', 'aal2');
select pg_temp.check('admin aal2', public.platform_session_authority(), '{"role":"admin","aal":"aal2","admin":true,"operator":true}');
select pg_temp.as_user('e4000000-0000-4000-8000-000000000002', 'aal1');
select pg_temp.check('operator aal1', public.platform_session_authority(), '{"role":"operator","aal":"aal1","admin":false,"operator":false}');
select pg_temp.as_user('e4000000-0000-4000-8000-000000000002', 'aal2');
select pg_temp.check('operator aal2', public.platform_session_authority(), '{"role":"operator","aal":"aal2","admin":false,"operator":true}');
select pg_temp.as_user('e4000000-0000-4000-8000-000000000003', 'aal2');
select pg_temp.check('ordinary aal2', public.platform_session_authority(), '{"role":null,"aal":"aal2","admin":false,"operator":false}');
select set_config('request.jwt.claims', '{"sub":"e4000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select pg_temp.check('admin without aal claim', public.platform_session_authority(), '{"role":"admin","aal":"","admin":false,"operator":false}');
select set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);
select pg_temp.check('no subject', public.platform_session_authority(), '{"role":null,"aal":"aal2","admin":false,"operator":false}');

-- 2. The private helpers answer only for the caller, never for a target identity.
select pg_temp.as_user('e4000000-0000-4000-8000-000000000003', 'aal2');
do $$
begin
  if private.is_platform_admin('e4000000-0000-4000-8000-000000000001')
    or private.is_platform_operator('e4000000-0000-4000-8000-000000000002') then
    raise exception 'helper granted authority for a non-caller identity';
  end if;
end;
$$;

-- 3. RLS policies built on the helpers require aal2: an operator reads commerce orders only with MFA.
select pg_temp.as_user('e4000000-0000-4000-8000-000000000002', 'aal1');
do $$
begin
  if exists (select 1 from public.commerce_orders where id = 'e4000000-0000-4000-8000-0000000000a1') then
    raise exception 'aal1 operator read the order through RLS';
  end if;
end;
$$;
select pg_temp.as_user('e4000000-0000-4000-8000-000000000002', 'aal2');
do $$
begin
  if not exists (select 1 from public.commerce_orders where id = 'e4000000-0000-4000-8000-0000000000a1') then
    raise exception 'aal2 operator could not read the order through RLS';
  end if;
end;
$$;
select pg_temp.as_user('e4000000-0000-4000-8000-000000000003', 'aal2');
do $$
begin
  if exists (select 1 from public.commerce_orders where id = 'e4000000-0000-4000-8000-0000000000a1') then
    raise exception 'ordinary identity read the order through RLS';
  end if;
end;
$$;
reset role;

rollback;
\echo platform_mfa_assurance: ok
