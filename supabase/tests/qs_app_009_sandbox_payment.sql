-- QS-APP-009: sandbox-only invoice and signed-event reconciliation DB contract.
begin;
insert into auth.users(id) values ('90000000-0000-4000-8000-000000000001'),('90000000-0000-4000-8000-000000000002'),('90000000-0000-4000-8000-000000000003');
insert into public.deals(id,title,status,creator_id,owner_id,currency,value_minor) values
('90000000-0000-4000-8000-000000000010','Sandbox fixture','proposed','90000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','USD',5000);
insert into public.deal_participants(deal_id,user_id,display_name,role) values
('90000000-0000-4000-8000-000000000010','90000000-0000-4000-8000-000000000002','Payer','counterparty');
insert into public.deal_offers(id,deal_id,version,status,proposed_by,proposer_side,value_minor,currency)
values('90000000-0000-4000-8000-000000000011','90000000-0000-4000-8000-000000000010',1,'proposed','90000000-0000-4000-8000-000000000001','owner',5000,'USD');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"90000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select public.accept_deal_offer('90000000-0000-4000-8000-000000000011',1);
select set_config('request.jwt.claims','{"sub":"90000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select set_config('test.q9.agreement',public.qs_commercial_review('90000000-0000-4000-8000-000000000010','90000000-0000-4000-8000-000000000011',1,'prepare')::text,true);
select set_config('test.q9.hash',snapshot_sha256,true) from public.deal_agreement_reviews where id=current_setting('test.q9.agreement')::uuid;
select public.qs_commercial_review('90000000-0000-4000-8000-000000000010','90000000-0000-4000-8000-000000000011',1,'acknowledge',current_setting('test.q9.agreement')::uuid,current_setting('test.q9.hash'));
select set_config('request.jwt.claims','{"sub":"90000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select public.qs_commercial_review('90000000-0000-4000-8000-000000000010','90000000-0000-4000-8000-000000000011',1,'acknowledge',current_setting('test.q9.agreement')::uuid,current_setting('test.q9.hash'));
select set_config('request.jwt.claims','{"sub":"90000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select set_config('test.q9.draft',public.qs_commercial_review('90000000-0000-4000-8000-000000000010','90000000-0000-4000-8000-000000000011',1,'invoice',current_setting('test.q9.agreement')::uuid,current_setting('test.q9.hash'),'90000000-0000-4000-8000-000000000020','Test deposit',5000)::text,true);
do $$ begin
 begin perform public.qs_issue_sandbox_invoice(current_setting('test.q9.draft')::uuid); raise exception 'Default-off admission bypass'; exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into private.qde_sandbox_admission(singleton,enabled) values(true,true);
set local role authenticated;
select set_config('test.q9.invoice',public.qs_issue_sandbox_invoice(current_setting('test.q9.draft')::uuid)::text,true);
do $$ begin
 if public.qs_issue_sandbox_invoice(current_setting('test.q9.draft')::uuid)::text<>current_setting('test.q9.invoice') then raise exception 'Duplicate invoice'; end if;
 begin perform public.qs_begin_sandbox_checkout(current_setting('test.q9.invoice')::uuid); raise exception 'Owner can pay as payer'; exception when insufficient_privilege then null; end;
 begin perform public.qs_bind_sandbox_checkout(current_setting('test.q9.invoice')::uuid,'cs_test_fixture'); raise exception 'User can bind'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"90000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
do $$ begin
 if exists(select 1 from public.deal_sandbox_invoices where id=current_setting('test.q9.invoice')::uuid) then raise exception 'Unrelated user reads invoice'; end if;
 begin perform public.qs_begin_sandbox_checkout(current_setting('test.q9.invoice')::uuid); raise exception 'Unrelated user can pay'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"90000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select public.qs_begin_sandbox_checkout(current_setting('test.q9.invoice')::uuid);
reset role;
set local role service_role;
select public.qs_bind_sandbox_checkout(current_setting('test.q9.invoice')::uuid,'cs_test_fixture');
-- event fixture carries exact bound identity; live events, mismatches, duplicate and late failures tested.
do $$
declare i text:=current_setting('test.q9.invoice'); e jsonb; r jsonb;
begin
 e:=jsonb_build_object('id','evt_q9_unpaid','type','checkout.session.completed','created',1800000000,'livemode',false,'data',jsonb_build_object('object',jsonb_build_object('id','cs_test_fixture','object','checkout.session','mode','payment','livemode',false,'client_reference_id',i,'metadata',jsonb_build_object('qs_flow','qde_sandbox_v1','sandbox_invoice_id',i),'amount_total',5000,'currency','usd','payment_status','unpaid','payment_intent','pi_q9_fixture')));
 r:=public.qs_reconcile_sandbox_checkout(e);
 if r->>'state'<>'processed' then raise exception 'Unpaid event not processed'; end if;
 e:=jsonb_set(jsonb_set(e,'{id}','"evt_q9_mismatch"'),'{data,object,amount_total}','5001');
 r:=public.qs_reconcile_sandbox_checkout(e);
 if r->>'state'<>'review' then raise exception 'Amount mismatch not quarantined'; end if;
 e:=jsonb_set(jsonb_set(jsonb_set(e,'{id}','"evt_q9_paid"'),'{data,object,amount_total}','5000'),'{data,object,payment_status}','"paid"');
 begin perform public.qs_reconcile_sandbox_checkout(jsonb_set(e,'{livemode}','true')); raise exception 'Live event accepted'; exception when invalid_parameter_value then null; end;
 r:=public.qs_reconcile_sandbox_checkout(e);
 if r->>'state'<>'processed' then raise exception 'Paid event not processed'; end if;
 r:=public.qs_reconcile_sandbox_checkout(e);
 if r->>'duplicate'<>'true' then raise exception 'Replay not idempotent'; end if;
 begin perform public.qs_reconcile_sandbox_checkout(jsonb_set(e,'{data,object,amount_total}','5001')); raise exception 'Changed replay accepted'; exception when check_violation then null; end;
 e:=jsonb_set(jsonb_set(e,'{id}','"evt_q9_late_fail"'),'{type}','"checkout.session.async_payment_failed"');
 perform public.qs_reconcile_sandbox_checkout(e);
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.deal_sandbox_invoices where id=current_setting('test.q9.invoice')::uuid and status='paid' and paid_event_id='evt_q9_paid' and paid_at is not null) then raise exception 'Receipt not preserved'; end if;
 if (select count(*) from public.commerce_stripe_events where sandbox_invoice_id=current_setting('test.q9.invoice')::uuid and target_kind='qde_sandbox' and order_id is null and payment_id is null)<>4 then raise exception 'Ledger target mismatch'; end if;
 if (select status from public.deals where id='90000000-0000-4000-8000-000000000010')<>'ready_for_agreement' then raise exception 'Sandbox changed deal authority'; end if;
end $$;
rollback;
