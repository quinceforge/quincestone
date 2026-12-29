-- Disposable test data only. Run after pending draft SQL in isolated CI.
begin;
insert into auth.users(id) values ('f2710000-0000-4000-8000-000000000001'), ('f2710000-0000-4000-8000-000000000002'), ('f2710000-0000-4000-8000-000000000003');
insert into public.workspaces(id,name,slug,created_by) values
 ('f2710000-0000-4000-8000-000000000010','Alpha','uci-fixture-alpha','f2710000-0000-4000-8000-000000000001'),
 ('f2710000-0000-4000-8000-000000000020','Beta','uci-fixture-beta','f2710000-0000-4000-8000-000000000002');
insert into public.workspace_members(workspace_id,user_id,role) values ('f2710000-0000-4000-8000-000000000010','f2710000-0000-4000-8000-000000000003','member');
insert into public.workspace_business_context(workspace_id,description,offerings,primary_customers) values
 ('f2710000-0000-4000-8000-000000000010','Alpha fixture business',array['Repairs'],'Fixture customers');
do $$ begin
  if has_table_privilege('anon','public.workspace_storefront_revisions','SELECT') or
     has_any_column_privilege('anon','public.workspace_storefront_revisions','INSERT') or
     has_column_privilege('authenticated','public.workspace_storefront_revisions','created_by','INSERT') or
     has_table_privilege('authenticated','public.workspace_storefront_revisions','UPDATE') or
     has_table_privilege('authenticated','public.workspace_storefront_revisions','DELETE') then
    raise exception 'Unsafe client privileges';
  end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','f2710000-0000-4000-8000-000000000001',true);
insert into public.workspace_storefront_revisions(workspace_id,revision,template,headline,introduction) values
 ('f2710000-0000-4000-8000-000000000010',1,'editorial','Alpha','Alpha draft content');
insert into public.workspace_storefront_revisions(workspace_id,revision,template,headline,introduction) values
 ('f2710000-0000-4000-8000-000000000010',2,'compact','Alpha two','Second draft content');
do $$ begin
  if (select count(*) from public.workspace_storefront_revisions) <> 2 then raise exception 'Expected two private revisions'; end if;
  if exists(select 1 from public.workspace_storefront_revisions where created_by <> auth.uid()) then raise exception 'Actor mismatch'; end if;
  begin
    insert into public.workspace_storefront_revisions(workspace_id,revision,template,headline,introduction) values ('f2710000-0000-4000-8000-000000000010',2,'editorial','Alpha','Stale revision content');
    raise exception 'Stale accepted';
  exception when serialization_failure or unique_violation then null; end;
  begin
    insert into public.workspace_storefront_revisions(workspace_id,revision,template,headline,introduction) values ('f2710000-0000-4000-8000-000000000020',1,'editorial','Beta','Unauthorized content');
    raise exception 'Cross-workspace write accepted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.workspace_storefront_revisions(workspace_id,revision,template,headline,introduction) values ('f2710000-0000-4000-8000-000000000010',3,'published','Alpha','Forged template content');
    raise exception 'Invalid template accepted';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claim.sub','f2710000-0000-4000-8000-000000000002',true);
do $$ begin
  if exists(select 1 from public.workspace_storefront_revisions) then raise exception 'Cross-workspace read leaked'; end if;
  begin
    insert into public.workspace_storefront_revisions(workspace_id,revision,template,headline,introduction) values ('f2710000-0000-4000-8000-000000000020',1,'editorial','Beta','Without business profile');
    raise exception 'Missing profile accepted';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claim.sub','f2710000-0000-4000-8000-000000000003',true);
do $$ begin
  if (select count(*) from public.workspace_storefront_revisions) <> 2 then raise exception 'Member read failed'; end if;
  begin
    insert into public.workspace_storefront_revisions(workspace_id,revision,template,headline,introduction) values ('f2710000-0000-4000-8000-000000000010',3,'editorial','Alpha','Member cannot write');
    raise exception 'Member write accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
