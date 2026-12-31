-- Run inside the qualification transaction; all identities are synthetic.
-- Every role sees all and only the authorized workspace IDs.
set local role authenticated;
select set_config('request.jwt.claim.sub','a1510000-0000-4000-8000-000000000001',true);
do $case$ begin
 if auth.uid() is distinct from 'a1510000-0000-4000-8000-000000000001'::uuid
    or (select count(*) from public.workspace_members) <> 2
    or exists(select 1 from public.workspace_members where workspace_id <> 'a1510000-0000-4000-8000-000000000011')
 then raise exception 'Owner A isolation failed'; end if;
end; $case$;
select set_config('request.jwt.claim.sub','a1510000-0000-4000-8000-000000000002',true);
do $case$ begin
 if auth.uid() is distinct from 'a1510000-0000-4000-8000-000000000002'::uuid
    or (select count(*) from public.workspace_members) <> 1
    or exists(select 1 from public.workspace_members where workspace_id <> 'a1510000-0000-4000-8000-000000000012')
 then raise exception 'Owner B isolation failed'; end if;
end; $case$;
select set_config('request.jwt.claim.sub','a1510000-0000-4000-8000-000000000003',true);
do $case$ begin
 if auth.uid() is distinct from 'a1510000-0000-4000-8000-000000000003'::uuid
    or (select count(*) from public.workspace_members) <> 2
    or exists(select 1 from public.workspace_members where workspace_id <> 'a1510000-0000-4000-8000-000000000011')
 then raise exception 'Ordinary member isolation failed'; end if;
end; $case$;
select set_config('request.jwt.claim.sub','a1510000-0000-4000-8000-000000000004',true);
do $case$ begin
 if auth.uid() is distinct from 'a1510000-0000-4000-8000-000000000004'::uuid
    or exists(select 1 from public.workspace_members)
 then raise exception 'Nonmember read leak'; end if;
end; $case$;
select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{}',true);
do $case$ begin
 if auth.uid() is not null or exists(select 1 from public.workspace_members)
 then raise exception 'Missing subject read leak'; end if;
end; $case$;
reset role;
-- Anonymous privileges must be denied at the table boundary.
do $case$ begin
 if has_table_privilege('anon','public.workspace_members','SELECT')
    or has_any_column_privilege('anon','public.workspace_members','SELECT')
 then raise exception 'Anonymous membership grant'; end if;
end; $case$;
