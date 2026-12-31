-- QS-APP-008: real QDE migration replay regression, no provider calls.
begin;
insert into auth.users(id) values
 ('80000000-0000-4000-8000-000000000001'),('80000000-0000-4000-8000-000000000002'),('80000000-0000-4000-8000-000000000003'),('80000000-0000-4000-8000-000000000004');
insert into public.deals(id,title,status,creator_id,owner_id,currency,value_minor)
values('80000000-0000-4000-8000-000000000010','Commercial review regression','proposed','80000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000001','USD',10000);
insert into public.deal_participants(deal_id,user_id,display_name,role)
values('80000000-0000-4000-8000-000000000010','80000000-0000-4000-8000-000000000002','Counterparty','counterparty'),
 ('80000000-0000-4000-8000-000000000010','80000000-0000-4000-8000-000000000003','Observer','observer');
insert into public.deal_offers(id,deal_id,version,status,proposed_by,proposer_side,value_minor,currency,summary)
values('80000000-0000-4000-8000-000000000011','80000000-0000-4000-8000-000000000010',1,'proposed','80000000-0000-4000-8000-000000000001','owner',10000,'USD','Scope');
insert into public.deal_terms(deal_id,offer_id,kind,label,value,visibility)
values ('80000000-0000-4000-8000-000000000010','80000000-0000-4000-8000-000000000011','custom','Public scope','{"text":"Scope"}','shared'),
 ('80000000-0000-4000-8000-000000000010','80000000-0000-4000-8000-000000000011','custom','Private cost','{"text":"SECRET"}','internal');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"80000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select public.accept_deal_offer('80000000-0000-4000-8000-000000000011',1);
do $$ begin
  begin perform public.qs_commercial_review('80000000-0000-4000-8000-000000000010','80000000-0000-4000-8000-000000000011',1,'prepare'); raise exception 'Counterparty prepared owner document'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"80000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$
declare d uuid:='80000000-0000-4000-8000-000000000010'; o uuid:='80000000-0000-4000-8000-000000000011'; a uuid; h text; x uuid;
begin
  a:=public.qs_commercial_review(d,o,1,'prepare');
  if a<>public.qs_commercial_review(d,o,1,'prepare') then raise exception 'Duplicate agreement'; end if;
  select snapshot_sha256 into h from public.deal_agreement_reviews where id=a;
  if not exists(select 1 from public.deal_agreement_reviews where id=a and snapshot::text like '%Public scope%' and snapshot::text not like '%SECRET%') then raise exception 'Snapshot leaked or omitted terms'; end if;
  begin perform public.qs_commercial_review(d,o,1,'acknowledge',a,repeat('0',64)); raise exception 'Stale fingerprint accepted'; exception when check_violation then null; end;
  x:=public.qs_commercial_review(d,o,1,'acknowledge',a,h);
  if x<>public.qs_commercial_review(d,o,1,'acknowledge',a,h) then raise exception 'Ack duplicated'; end if;
  begin perform public.qs_commercial_review(d,o,1,'invoice',a,h,'80000000-0000-4000-8000-000000000020','Deposit',5000); raise exception 'Invoice before both acknowledgements'; exception when check_violation then null; end;
  begin update public.deal_agreement_reviews set value_minor=1 where id=a; raise exception 'Direct mutation granted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"80000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
do $$ declare a public.deal_agreement_reviews%rowtype; begin
  select * into a from public.deal_agreement_reviews where deal_id='80000000-0000-4000-8000-000000000010';
  if a.id is null then raise exception 'Observer read lost'; end if;
  begin perform public.qs_commercial_review(a.deal_id,a.offer_id,a.offer_version,'acknowledge',a.id,a.snapshot_sha256); raise exception 'Observer acknowledged'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"80000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$ declare a public.deal_agreement_reviews%rowtype; begin
  select * into a from public.deal_agreement_reviews where deal_id='80000000-0000-4000-8000-000000000010';
  perform public.qs_commercial_review(a.deal_id,a.offer_id,a.offer_version,'acknowledge',a.id,a.snapshot_sha256);
  perform public.qs_commercial_review(a.deal_id,a.offer_id,a.offer_version,'dispute',a.id,a.snapshot_sha256,'80000000-0000-4000-8000-000000000025','Review scope');
  begin perform public.qs_commercial_review(a.deal_id,a.offer_id,a.offer_version,'invoice',a.id,a.snapshot_sha256,'80000000-0000-4000-8000-000000000020','Deposit',5000); raise exception 'Counterparty drafted invoice'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"80000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ declare a public.deal_agreement_reviews%rowtype; x uuid; begin
  select * into a from public.deal_agreement_reviews where deal_id='80000000-0000-4000-8000-000000000010';
  x:=public.qs_commercial_review(a.deal_id,a.offer_id,1,'invoice',a.id,a.snapshot_sha256,'80000000-0000-4000-8000-000000000020','Deposit',5000);
  if x<>public.qs_commercial_review(a.deal_id,a.offer_id,1,'invoice',a.id,a.snapshot_sha256,'80000000-0000-4000-8000-000000000020','Deposit',5000) then raise exception 'Duplicate draft'; end if;
  begin perform public.qs_commercial_review(a.deal_id,a.offer_id,1,'invoice',a.id,a.snapshot_sha256,'80000000-0000-4000-8000-000000000020','Changed',5000); raise exception 'Replay changed payload'; exception when unique_violation then null; end;
  begin perform public.qs_commercial_review(a.deal_id,a.offer_id,1,'invoice',a.id,a.snapshot_sha256,'80000000-0000-4000-8000-000000000021','Remainder',5001); raise exception 'Excess invoice'; exception when check_violation then null; end;
  perform public.qs_commercial_review(a.deal_id,a.offer_id,1,'delivery',a.id,a.snapshot_sha256,'80000000-0000-4000-8000-000000000022','Delivery schedule');
  if (select count(*) from public.deal_commercial_requests where agreement_id=a.id)<>1 then raise exception 'Request missing'; end if;
  if (select count(*) from public.deal_invoice_drafts where agreement_id=a.id)<>1 then raise exception 'Draft count'; end if;
  if (select status from public.deals where id=a.deal_id)<>'ready_for_agreement' then raise exception 'Inferred deal execution'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"80000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$ begin if exists(select 1 from public.deal_invoice_drafts where deal_id='80000000-0000-4000-8000-000000000010') then raise exception 'Draft visible to counterparty'; end if; end $$;
reset role;
update public.deal_participants set removed_at=now(),removed_by='80000000-0000-4000-8000-000000000001' where user_id='80000000-0000-4000-8000-000000000002' and deal_id='80000000-0000-4000-8000-000000000010';
set local role authenticated;
do $$ begin if exists(select 1 from public.deal_agreement_reviews where deal_id='80000000-0000-4000-8000-000000000010') then raise exception 'Removed participant retains access'; end if; end $$;
select set_config('request.jwt.claims','{"sub":"80000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
do $$ begin
  if exists(select 1 from public.deal_agreement_reviews where deal_id='80000000-0000-4000-8000-000000000010') then raise exception 'Unrelated user sees agreement'; end if;
  begin perform public.qs_commercial_review('80000000-0000-4000-8000-000000000010','80000000-0000-4000-8000-000000000011',1,'prepare'); raise exception 'Unrelated user can prepare'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.qs_commercial_review('80000000-0000-4000-8000-000000000010','80000000-0000-4000-8000-000000000011',1,'prepare'); raise exception 'Anon can call'; exception when insufficient_privilege then null; end;
end $$;
rollback;
