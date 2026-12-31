-- Disposable full migration replay regression.
begin;
insert into auth.users(id) values
 ('a1000000-0000-4000-8000-000000000001'),('a1000000-0000-4000-8000-000000000002'),('a1000000-0000-4000-8000-000000000003'),('a1000000-0000-4000-8000-000000000004'),('a1000000-0000-4000-8000-000000000005');
insert into public.workspaces(id,name,slug,created_by) values
 ('a1000000-0000-4000-8000-0000000000a1','Execution A','qs-execution-a','a1000000-0000-4000-8000-000000000001'),
 ('a1000000-0000-4000-8000-0000000000b1','Execution B','qs-execution-b','a1000000-0000-4000-8000-000000000005');
insert into public.workspace_members(workspace_id,user_id,role) values
 ('a1000000-0000-4000-8000-0000000000a1','a1000000-0000-4000-8000-000000000001','owner'),
 ('a1000000-0000-4000-8000-0000000000a1','a1000000-0000-4000-8000-000000000002','admin'),
 ('a1000000-0000-4000-8000-0000000000a1','a1000000-0000-4000-8000-000000000003','member'),
 ('a1000000-0000-4000-8000-0000000000b1','a1000000-0000-4000-8000-000000000005','owner') on conflict(workspace_id,user_id) do nothing;
insert into public.customers(id,workspace_id,full_name) values
 ('a1000000-0000-4000-8000-0000000000c1','a1000000-0000-4000-8000-0000000000a1','Customer A'),
 ('a1000000-0000-4000-8000-0000000000c2','a1000000-0000-4000-8000-0000000000b1','Customer B');
insert into public.deals(id,title,status,creator_id,owner_id,workspace_id,currency,value_minor)
values('a1000000-0000-4000-8000-0000000000d1','Planning deal','proposed','a1000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-0000000000a1','USD',10000);
insert into public.deal_participants(deal_id,user_id,display_name,role)
values('a1000000-0000-4000-8000-0000000000d1','a1000000-0000-4000-8000-000000000004','Counterparty','counterparty');
insert into public.deal_offers(id,deal_id,version,status,proposed_by,proposer_side,value_minor,currency)
values('a1000000-0000-4000-8000-0000000000d2','a1000000-0000-4000-8000-0000000000d1',1,'proposed','a1000000-0000-4000-8000-000000000001','owner',10000,'USD');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select public.accept_deal_offer('a1000000-0000-4000-8000-0000000000d2',1);
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select set_config('test.q10.w','a1000000-0000-4000-8000-0000000000a1',true);
select set_config('test.q10.agreement',public.qs_commercial_review('a1000000-0000-4000-8000-0000000000d1','a1000000-0000-4000-8000-0000000000d2',1,'prepare')::text,true);
select set_config('test.q10.hash',snapshot_sha256,true) from public.deal_agreement_reviews where id=current_setting('test.q10.agreement')::uuid;
select public.qs_commercial_review('a1000000-0000-4000-8000-0000000000d1','a1000000-0000-4000-8000-0000000000d2',1,'acknowledge',current_setting('test.q10.agreement')::uuid,current_setting('test.q10.hash'));
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select public.qs_commercial_review('a1000000-0000-4000-8000-0000000000d1','a1000000-0000-4000-8000-0000000000d2',1,'acknowledge',current_setting('test.q10.agreement')::uuid,current_setting('test.q10.hash'));
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select set_config('test.q10.plan',public.qs_commercial_review('a1000000-0000-4000-8000-0000000000d1','a1000000-0000-4000-8000-0000000000d2',1,'delivery',current_setting('test.q10.agreement')::uuid,current_setting('test.q10.hash'),'a1000000-0000-4000-8000-0000000000e2','Planning milestone')::text,true);
select set_config('test.q10.project',public.qs_business_execution(current_setting('test.q10.w')::uuid,'a1000000-0000-4000-8000-0000000000e1','create_project','{"title":"Internal project","customer_id":"a1000000-0000-4000-8000-0000000000c1"}')::text,true);
do $$ declare w uuid:=current_setting('test.q10.w')::uuid; p uuid:=current_setting('test.q10.project')::uuid; a uuid; d uuid; begin
 if public.qs_business_execution(w,'a1000000-0000-4000-8000-0000000000e1','create_project','{"title":"Internal project","customer_id":"a1000000-0000-4000-8000-0000000000c1"}')<>p then raise exception 'Project replay duplicate'; end if;
 begin perform public.qs_business_execution(w,'a1000000-0000-4000-8000-0000000000e1','create_project','{"title":"Changed"}'); raise exception 'Changed replay accepted'; exception when unique_violation then null; end;
 begin perform public.qs_business_execution(w,gen_random_uuid(),'create_project','{"title":"Cross tenant customer","customer_id":"a1000000-0000-4000-8000-0000000000c2"}'); raise exception 'Cross tenant customer link'; exception when insufficient_privilege then null; end;
 begin perform public.qs_business_execution(w,gen_random_uuid(),'create_task',jsonb_build_object('project_id',p,'title','Cross tenant task','assignee_id','a1000000-0000-4000-8000-000000000005')); raise exception 'Cross tenant assignee'; exception when insufficient_privilege then null; end;
 a:=public.qs_business_execution(w,gen_random_uuid(),'create_task',jsonb_build_object('project_id',p,'title','Task','assignee_id','a1000000-0000-4000-8000-000000000003'));
 perform set_config('test.q10.task',a::text,true);
 d:=public.qs_business_execution(w,gen_random_uuid(),'create_document',jsonb_build_object('project_id',p,'title','Internal memo','body','Private internal content'));
 perform public.qs_business_execution(w,gen_random_uuid(),'revise_document',jsonb_build_object('project_id',p,'title','Internal memo','body','Updated internal content','record_id',(select document_id from public.business_project_documents where id=d),'expected_version',1));
 if (select count(*) from public.business_project_documents where project_id=p)<>2 then raise exception 'Document history missing'; end if;
 perform public.qs_business_execution(w,gen_random_uuid(),'project_state',jsonb_build_object('project_id',p,'expected_version',1,'state','active'));
 begin perform public.qs_business_execution(w,gen_random_uuid(),'project_state',jsonb_build_object('project_id',p,'expected_version',1,'state','review')); raise exception 'Stale project transition accepted'; exception when object_not_in_prerequisite_state then null; end;
 begin perform public.qs_business_execution(w,gen_random_uuid(),'project_state',jsonb_build_object('project_id',p,'expected_version',2,'state','review')); raise exception 'Incomplete task review accepted'; exception when object_not_in_prerequisite_state then null; end;
 begin update public.business_projects set status='completed' where id=p; raise exception 'Direct mutation accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
do $$ declare w uuid:=current_setting('test.q10.w')::uuid; p uuid:=current_setting('test.q10.project')::uuid; t uuid:=current_setting('test.q10.task')::uuid; begin
 begin perform public.qs_business_execution(w,gen_random_uuid(),'create_task',jsonb_build_object('project_id',p,'title','Unauthorized')); raise exception 'Member created task'; exception when insufficient_privilege then null; end;
 perform public.qs_business_execution(w,gen_random_uuid(),'task_state',jsonb_build_object('project_id',p,'record_id',t,'expected_version',1,'state','in_progress'));
 perform public.qs_business_execution(w,gen_random_uuid(),'task_state',jsonb_build_object('project_id',p,'record_id',t,'expected_version',2,'state','done'));
end $$;
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ declare w uuid:=current_setting('test.q10.w')::uuid; p uuid:=current_setting('test.q10.project')::uuid; d uuid; u uuid; begin
 perform public.qs_business_execution(w,gen_random_uuid(),'project_state',jsonb_build_object('project_id',p,'expected_version',2,'state','review'));
 begin perform public.qs_business_execution(w,gen_random_uuid(),'project_state',jsonb_build_object('project_id',p,'expected_version',3,'state','completed','body','Self approval')); raise exception 'Self review accepted'; exception when insufficient_privilege then null; end;
 d:=public.qs_business_execution(w,gen_random_uuid(),'create_project','{"title":"Deal planning","deal_id":"a1000000-0000-4000-8000-0000000000d1"}');
 perform set_config('test.q10.dealproject',d::text,true);
 perform public.qs_business_execution(w,gen_random_uuid(),'import_milestone',jsonb_build_object('project_id',d,'source_plan_id',current_setting('test.q10.plan')::uuid));
 if not exists(select 1 from public.business_project_tasks where project_id=d and source_plan_id=current_setting('test.q10.plan')::uuid and kind='milestone' and status='todo') then raise exception 'Plan import lost canonical reference'; end if;
 begin perform public.qs_business_execution(w,gen_random_uuid(),'import_milestone',jsonb_build_object('project_id',d,'source_plan_id',current_setting('test.q10.plan')::uuid)); raise exception 'Duplicate plan import'; exception when unique_violation then null; end;
 perform public.qs_business_execution(w,gen_random_uuid(),'create_document',jsonb_build_object('project_id',d,'title','Private planning','body','Never shared'));
 u:=public.qs_business_execution(w,gen_random_uuid(),'share_progress',jsonb_build_object('project_id',d,'body','Planning update only'));
 perform set_config('test.q10.progress',u::text,true);
end $$;
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select public.qs_business_execution(current_setting('test.q10.w')::uuid,gen_random_uuid(),'project_state',jsonb_build_object('project_id',current_setting('test.q10.project')::uuid,'expected_version',3,'state','completed','body','Independent internal review'));
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
do $$ declare p uuid:=current_setting('test.q10.dealproject')::uuid; u uuid:=current_setting('test.q10.progress')::uuid; a uuid; begin
 if exists(select 1 from public.business_projects where id=p) or exists(select 1 from public.business_project_documents where project_id=p) then raise exception 'Private project leak'; end if;
 if not exists(select 1 from public.business_deal_progress where id=u and body='Planning update only') then raise exception 'Shared update unavailable'; end if;
 a:=public.qs_ack_business_progress(u);if public.qs_ack_business_progress(u)<>a then raise exception 'Duplicate acknowledgement'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000005","role":"authenticated"}',true);
do $$ begin
 if exists(select 1 from public.business_projects where id=current_setting('test.q10.project')::uuid) or exists(select 1 from public.business_deal_progress where id=current_setting('test.q10.progress')::uuid) then raise exception 'Cross tenant read'; end if;
 begin perform public.qs_ack_business_progress(current_setting('test.q10.progress')::uuid); raise exception 'Unrelated acknowledgement'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.deal_participants set removed_at=now() where deal_id='a1000000-0000-4000-8000-0000000000d1' and user_id='a1000000-0000-4000-8000-000000000004';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
do $$ begin if exists(select 1 from public.business_deal_progress where id=current_setting('test.q10.progress')::uuid) then raise exception 'Revoked counterparty still reads'; end if; end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.business_projects where id=current_setting('test.q10.project')::uuid and status='completed' and reviewed_by='a1000000-0000-4000-8000-000000000002') then raise exception 'Independent review missing'; end if;
 if (select status from public.deals where id='a1000000-0000-4000-8000-0000000000d1')<>'ready_for_agreement' then raise exception 'Project inferred commercial execution'; end if;
 if (select count(*) from public.events where aggregate_id=current_setting('test.q10.project')::uuid and event_type like 'execution.%')<>9 then raise exception 'Unexpected audit event count'; end if;
end $$;
rollback;
