-- Disposable test of exact request replay, payload conflicts, and resolving once.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('af700000-0000-4000-8000-000000000001'),('af700000-0000-4000-8000-000000000002'),('af700000-0000-4000-8000-000000000003');
insert into public.workspaces(id,name,slug,created_by) values ('af700000-0000-4000-8000-0000000000a1','Request replay fixture','qs-qde-request-replay','af700000-0000-4000-8000-000000000001');
insert into public.workspace_members(workspace_id,user_id,role) values ('af700000-0000-4000-8000-0000000000a1','af700000-0000-4000-8000-000000000001','owner'),('af700000-0000-4000-8000-0000000000a1','af700000-0000-4000-8000-000000000002','admin') on conflict(workspace_id,user_id) do nothing;
do $$begin
 if has_function_privilege('anon','public.qs_request_deal_decision(uuid,text,uuid,uuid,text,uuid)','EXECUTE') or has_table_privilege('authenticated','public.deal_decisions','UPDATE') then raise exception 'Request authority leak'; end if;
end;$$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"af700000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select set_config('test.q7.deal',public.create_deal_draft('Replay fixture',null,'USD',1000,null,null,null,'af700000-0000-4000-8000-0000000000a1')::text,true);
select set_config('test.q7.decision',public.qs_request_deal_decision(current_setting('test.q7.deal')::uuid,'Review',null,'af700000-0000-4000-8000-000000000002','Original reason','af700000-0000-4000-8000-0000000000e1')::text,true);
do $$declare d uuid:=current_setting('test.q7.deal')::uuid; r uuid:='af700000-0000-4000-8000-0000000000e1'; a uuid:='af700000-0000-4000-8000-000000000002';begin
 if public.qs_request_deal_decision(d,' Review ',null,a,'Original reason',r)<>current_setting('test.q7.decision')::uuid then raise exception 'Replay created another decision';end if;
 begin
  perform public.qs_request_deal_decision(d,'Review',null,a,'Changed reason',r);
  raise exception 'Changed payload reused request';
 exception when invalid_parameter_value then null;end;
end;$$;
select set_config('request.jwt.claims','{"sub":"af700000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select public.decide_deal_decision(current_setting('test.q7.decision')::uuid,'approved','Decision response');
select set_config('request.jwt.claims','{"sub":"af700000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$begin
 if public.qs_request_deal_decision(current_setting('test.q7.deal')::uuid,'Review',null,'af700000-0000-4000-8000-000000000002','Original reason','af700000-0000-4000-8000-0000000000e1')<>current_setting('test.q7.decision')::uuid then raise exception 'Resolved request replay lost identity';end if;
end;$$;
select set_config('request.jwt.claims','{"sub":"af700000-0000-4000-8000-000000000003","role":"authenticated"}',true);
do $$begin
 begin
 perform public.qs_request_deal_decision(current_setting('test.q7.deal')::uuid,'Review',null,'af700000-0000-4000-8000-000000000002','Original reason','af700000-0000-4000-8000-0000000000e1');
 raise exception 'Unauthorized actor recovered decision';
 exception when insufficient_privilege then null;end;
end;$$;
reset role;
do $$begin
 if (select count(*) from public.deal_decisions where deal_id=current_setting('test.q7.deal')::uuid)<>1 or (select count(*) from public.deal_events where deal_id=current_setting('test.q7.deal')::uuid and event_type='decision_requested')<>1 then raise exception 'Duplicate request or audit';end if;
end;$$;
rollback;
