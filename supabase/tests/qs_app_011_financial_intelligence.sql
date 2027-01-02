-- QS-APP-011: financial source truth, separate review, currency and tenant isolation.
begin;
insert into auth.users(id) values ('a1100000-0000-4000-8000-000000000001'),('a1100000-0000-4000-8000-000000000002'),('a1100000-0000-4000-8000-000000000003'),('a1100000-0000-4000-8000-000000000004'),('a1100000-0000-4000-8000-000000000005');
insert into public.workspaces(id,name,slug,created_by) values
 ('a1100000-0000-4000-8000-0000000000a1','Finance A','qs-finance-a','a1100000-0000-4000-8000-000000000001'),
 ('a1100000-0000-4000-8000-0000000000b1','Finance B','qs-finance-b','a1100000-0000-4000-8000-000000000005');
insert into public.workspace_members(workspace_id,user_id,role) values
 ('a1100000-0000-4000-8000-0000000000a1','a1100000-0000-4000-8000-000000000001','owner'),
 ('a1100000-0000-4000-8000-0000000000a1','a1100000-0000-4000-8000-000000000002','admin'),
 ('a1100000-0000-4000-8000-0000000000a1','a1100000-0000-4000-8000-000000000003','member'),
 ('a1100000-0000-4000-8000-0000000000b1','a1100000-0000-4000-8000-000000000005','owner') on conflict(workspace_id,user_id) do nothing;
insert into public.customers(id,workspace_id,full_name) values ('a1100000-0000-4000-8000-0000000000c1','a1100000-0000-4000-8000-0000000000a1','Finance customer');
insert into public.deals(id,title,status,creator_id,owner_id,workspace_id,currency,value_minor)
values('a1100000-0000-4000-8000-0000000000d1','Negotiated value fixture','proposed','a1100000-0000-4000-8000-000000000001','a1100000-0000-4000-8000-000000000001','a1100000-0000-4000-8000-0000000000a1','USD',10000);
insert into public.deal_participants(deal_id,user_id,display_name,role)
values('a1100000-0000-4000-8000-0000000000d1','a1100000-0000-4000-8000-000000000004','Counterparty','counterparty');
insert into public.deal_offers(id,deal_id,version,status,proposed_by,proposer_side,value_minor,currency)
values('a1100000-0000-4000-8000-0000000000d2','a1100000-0000-4000-8000-0000000000d1',1,'proposed','a1100000-0000-4000-8000-000000000001','owner',10000,'USD');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1100000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select public.accept_deal_offer('a1100000-0000-4000-8000-0000000000d2',1);
select set_config('request.jwt.claims','{"sub":"a1100000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select set_config('test.q11.w','a1100000-0000-4000-8000-0000000000a1',true);
select set_config('test.q11.agreement',public.qs_commercial_review('a1100000-0000-4000-8000-0000000000d1','a1100000-0000-4000-8000-0000000000d2',1,'prepare')::text,true);
select set_config('test.q11.hash',snapshot_sha256,true) from public.deal_agreement_reviews where id=current_setting('test.q11.agreement')::uuid;
select public.qs_commercial_review('a1100000-0000-4000-8000-0000000000d1','a1100000-0000-4000-8000-0000000000d2',1,'acknowledge',current_setting('test.q11.agreement')::uuid,current_setting('test.q11.hash'));
select set_config('request.jwt.claims','{"sub":"a1100000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select public.qs_commercial_review('a1100000-0000-4000-8000-0000000000d1','a1100000-0000-4000-8000-0000000000d2',1,'acknowledge',current_setting('test.q11.agreement')::uuid,current_setting('test.q11.hash'));
select set_config('request.jwt.claims','{"sub":"a1100000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select public.qs_commercial_review('a1100000-0000-4000-8000-0000000000d1','a1100000-0000-4000-8000-0000000000d2',1,'invoice',current_setting('test.q11.agreement')::uuid,current_setting('test.q11.hash'),'a1100000-0000-4000-8000-0000000000e1','Planned invoice',4000,current_date+10);
select public.qs_create_opportunity(current_setting('test.q11.w')::uuid,'a1100000-0000-4000-8000-0000000000c1','Open pipeline','NGN',7000,gen_random_uuid());
select set_config('test.q11.project',public.qs_business_execution(current_setting('test.q11.w')::uuid,gen_random_uuid(),'create_project','{"title":"Cost project"}')::text,true);
do $$ declare w uuid:=current_setting('test.q11.w')::uuid; p uuid:=current_setting('test.q11.project')::uuid; e uuid; b uuid; payload jsonb; report jsonb; usd jsonb; ngn jsonb; begin
 payload:=jsonb_build_object('project_id',p,'title','Hosting expense','currency','USD','category','software','amount_minor',1000,'incurred_on',current_date,'due_on',current_date+1,'reference','Synthetic invoice reference');
 e:=public.qs_finance_command(w,'a1100000-0000-4000-8000-0000000000f1','record_expense',payload);
 if public.qs_finance_command(w,'a1100000-0000-4000-8000-0000000000f1','record_expense',payload)<>e then raise exception 'Expense replay duplicate'; end if;
 begin perform public.qs_finance_command(w,'a1100000-0000-4000-8000-0000000000f1','record_expense',jsonb_set(payload,'{amount_minor}','1001')); raise exception 'Changed replay accepted'; exception when unique_violation then null; end;
 perform set_config('test.q11.expense',e::text,true);
 begin perform public.qs_finance_command(w,gen_random_uuid(),'approve_expense',jsonb_build_object('record_id',e,'expected_version',1,'note','Self approval')); raise exception 'Self approval accepted'; exception when insufficient_privilege then null; end;
 b:=public.qs_finance_command(w,gen_random_uuid(),'set_budget',jsonb_build_object('project_id',p,'currency','USD','amount_minor',3000,'expected_version',0,'note','Initial'));
 perform public.qs_finance_command(w,gen_random_uuid(),'set_budget',jsonb_build_object('project_id',p,'currency','USD','amount_minor',4000,'expected_version',1,'note','Revised'));
 begin perform public.qs_finance_command(w,gen_random_uuid(),'set_budget',jsonb_build_object('project_id',p,'currency','USD','amount_minor',1,'expected_version',1,'note','Stale')); raise exception 'Stale budget accepted'; exception when object_not_in_prerequisite_state then null; end;
 if (select count(*) from public.business_project_budget_versions where project_id=p)<>2 then raise exception 'Budget history missing'; end if;
 report:=public.qs_finance_report(w);
 select value into usd from jsonb_array_elements(report->'currency_totals') where value->>'currency'='USD';
 select value into ngn from jsonb_array_elements(report->'currency_totals') where value->>'currency'='NGN';
 if usd->>'accepted_minor' is distinct from '10000' or usd->>'draft_invoice_minor' is distinct from '4000' or usd->>'approved_expense_minor' is distinct from '0' or usd->>'budget_minor' is distinct from '4000' or ngn->>'pipeline_minor' is distinct from '7000' or report->'live_revenue_available' is distinct from 'false'::jsonb then raise exception 'Financial source truth invalid: %',report; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"a1100000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$ declare w uuid:=current_setting('test.q11.w')::uuid; e uuid:=current_setting('test.q11.expense')::uuid; report jsonb; usd jsonb; begin
 perform public.qs_finance_command(w,gen_random_uuid(),'approve_expense',jsonb_build_object('record_id',e,'expected_version',1,'note','Verified internal evidence'));
 report:=public.qs_finance_report(w);
 select value into usd from jsonb_array_elements(report->'currency_totals') where value->>'currency'='USD';
 if usd->>'approved_unsettled_minor' is distinct from '1000' or usd->>'recorded_paid_minor' is distinct from '0' then raise exception 'Unsettled amount invalid'; end if;
 perform public.qs_finance_command(w,gen_random_uuid(),'record_settlement',jsonb_build_object('record_id',e,'expected_version',2,'settled_on',current_date,'reference','Synthetic payment receipt'));
 report:=public.qs_finance_report(w);
 select value into usd from jsonb_array_elements(report->'currency_totals') where value->>'currency'='USD';
 if usd->>'approved_unsettled_minor' is distinct from '0' or usd->>'approved_expense_minor' is distinct from '1000' or usd->>'recorded_paid_minor' is distinct from '1000' then raise exception 'Settlement amounts invalid'; end if;
 begin update public.business_expenses set status='approved' where id=e; raise exception 'Direct expense mutation'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"a1100000-0000-4000-8000-000000000003","role":"authenticated"}',true);
do $$ begin
 if exists(select 1 from public.business_expenses where id=current_setting('test.q11.expense')::uuid) then raise exception 'Member finance leak'; end if;
 begin perform public.qs_finance_report(current_setting('test.q11.w')::uuid); raise exception 'Member report leak'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"a1100000-0000-4000-8000-000000000005","role":"authenticated"}',true);
do $$ begin
 if exists(select 1 from public.business_expenses where id=current_setting('test.q11.expense')::uuid) then raise exception 'Cross tenant finance leak'; end if;
 begin perform public.qs_finance_report(current_setting('test.q11.w')::uuid); raise exception 'Cross tenant report leak'; exception when insufficient_privilege then null; end;
 begin perform public.qs_finance_command('a1100000-0000-4000-8000-0000000000b1',gen_random_uuid(),'set_budget',jsonb_build_object('project_id',current_setting('test.q11.project'),'currency','USD','amount_minor',100,'expected_version',0,'note','Unauthorized')); raise exception 'Cross tenant budget'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.events where aggregate_id=current_setting('test.q11.expense')::uuid and event_type like 'finance.%')<>3 then raise exception 'Expense audit duplication'; end if;
end $$;
rollback;
