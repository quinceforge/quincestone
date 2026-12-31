-- Disposable replay only. Real QDE, workspace membership, RLS and event contracts.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values
 ('af600000-0000-4000-8000-000000000001'), ('af600000-0000-4000-8000-000000000002'), ('af600000-0000-4000-8000-000000000003');
insert into public.workspaces(id,name,slug,created_by) values
 ('af600000-0000-4000-8000-0000000000a1','Opportunity A','qs-opportunity-a','af600000-0000-4000-8000-000000000001'),
 ('af600000-0000-4000-8000-0000000000b1','Opportunity B','qs-opportunity-b','af600000-0000-4000-8000-000000000003');
insert into public.workspace_members(workspace_id,user_id,role) values
 ('af600000-0000-4000-8000-0000000000a1','af600000-0000-4000-8000-000000000001','owner'),
 ('af600000-0000-4000-8000-0000000000a1','af600000-0000-4000-8000-000000000002','member'),
 ('af600000-0000-4000-8000-0000000000b1','af600000-0000-4000-8000-000000000003','owner')
 on conflict (workspace_id,user_id) do nothing;
insert into public.customers(id,workspace_id,full_name) values
 ('af600000-0000-4000-8000-0000000000c1','af600000-0000-4000-8000-0000000000a1','Customer fixture A'),
 ('af600000-0000-4000-8000-0000000000c2','af600000-0000-4000-8000-0000000000b1','Customer fixture B');
do $$
begin
 if has_table_privilege('authenticated','public.business_opportunities','INSERT,UPDATE,DELETE,TRUNCATE')
 or has_table_privilege('anon','public.business_opportunities','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
 or has_function_privilege('anon','public.qs_create_opportunity(uuid,uuid,text,text,integer,uuid)','EXECUTE')
 or has_function_privilege('authenticated','private.require_qs_opportunity_writer(uuid)','EXECUTE') then
  raise exception 'Opportunity privilege leak';
 end if;
end;
$$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"af600000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select set_config('test.opportunity',public.qs_create_opportunity('af600000-0000-4000-8000-0000000000a1','af600000-0000-4000-8000-0000000000c1','Project fixture','usd',12000,'af600000-0000-4000-8000-0000000000d1')::text,true);
do $$
declare w uuid:='af600000-0000-4000-8000-0000000000a1'; c uuid:='af600000-0000-4000-8000-0000000000c1'; o uuid:=current_setting('test.opportunity')::uuid; r uuid:='af600000-0000-4000-8000-0000000000d1'; d uuid;
begin
 if public.qs_create_opportunity(w,c,' Project fixture ','USD',12000,r)<>o then raise exception 'Create replay duplicate'; end if;
 begin
  perform public.qs_create_opportunity(w,c,'Changed payload','USD',12000,r);
  raise exception 'Conflicting replay accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
  perform public.qs_create_opportunity(w,'af600000-0000-4000-8000-0000000000c2','Cross-tenant fixture','USD',null,gen_random_uuid());
  raise exception 'Cross-workspace customer accepted';
 exception when insufficient_privilege then null;
 end;
 begin
  perform public.qs_prepare_opportunity_proposal(w,o,1);
  raise exception 'Unqualified proposal accepted';
 exception when object_not_in_prerequisite_state then null;
 end;
 perform public.qs_transition_opportunity(w,o,1,'qualified');
 perform public.qs_transition_opportunity(w,o,1,'qualified');
 begin
  perform public.qs_transition_opportunity(w,o,1,'lost');
  raise exception 'Stale transition accepted';
 exception when object_not_in_prerequisite_state then null;
 end;
 d:=public.qs_prepare_opportunity_proposal(w,o,2);
 if public.qs_prepare_opportunity_proposal(w,o,2)<>d then raise exception 'Duplicate proposal'; end if;
 if not exists(select 1 from public.business_opportunities where id=o and stage='proposal' and version=3 and deal_id=d)
 or not exists(select 1 from public.deals where id=d and workspace_id=w and status='draft' and value_minor=12000) then
  raise exception 'Proposal binding failed';
 end if;
 begin
  perform public.qs_transition_opportunity(w,o,3,'won');
  raise exception 'Unverified win accepted';
 exception when object_not_in_prerequisite_state then null;
 end;
 begin
  update public.business_opportunities set stage='won' where id=o;
  raise exception 'Direct stage mutation accepted';
 exception when insufficient_privilege then null;
 end;
end;
$$;
select set_config('request.jwt.claims','{"sub":"af600000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$
begin
 if not exists(select 1 from public.business_opportunities where id=current_setting('test.opportunity')::uuid) then raise exception 'Member read denied'; end if;
 begin
  perform public.qs_create_opportunity('af600000-0000-4000-8000-0000000000a1','af600000-0000-4000-8000-0000000000c1','Member fixture','USD',null,gen_random_uuid());
  raise exception 'Member obtained write authority';
 exception when insufficient_privilege then null;
 end;
end;
$$;
select set_config('request.jwt.claims','{"sub":"af600000-0000-4000-8000-000000000003","role":"authenticated"}',true);
do $$
begin
 if exists(select 1 from public.business_opportunities where id=current_setting('test.opportunity')::uuid) then raise exception 'Cross-tenant visibility'; end if;
 begin
  perform public.qs_prepare_opportunity_proposal('af600000-0000-4000-8000-0000000000b1',current_setting('test.opportunity')::uuid,2);
  raise exception 'Cross-tenant proposal accepted';
 exception when insufficient_privilege then null;
 end;
end;
$$;
reset role;
do $$
begin
 if (select count(*) from public.events where aggregate_type='business_opportunity' and aggregate_id=current_setting('test.opportunity')::uuid)<>3 then raise exception 'Missing or duplicate audit events'; end if;
 if (select count(*) from public.deals where workspace_id='af600000-0000-4000-8000-0000000000a1')<>1 then raise exception 'Duplicate deal'; end if;
end;
$$;
rollback;
