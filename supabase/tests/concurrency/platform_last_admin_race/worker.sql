select case when :worker % 2 = 0 then 'c3a00000-0000-4000-8000-000000000001' else 'c3a00000-0000-4000-8000-000000000002' end as actor,
       case when :worker % 2 = 0 then 'c3a00000-0000-4000-8000-000000000002' else 'c3a00000-0000-4000-8000-000000000001' end as target
\gset
select set_config('request.jwt.claims', json_build_object('sub', :'actor', 'role', 'authenticated', 'aal', 'aal2')::text, false);
set role authenticated;
select public.revoke_platform_role(:'target', 'Concurrency probe: remove the other administrator');
