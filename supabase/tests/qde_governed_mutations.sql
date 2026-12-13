-- Disposable database only; all synthetic fixtures and changes are rolled back.
begin;
insert into auth.users(id) values
 ('f2000000-0000-4000-8000-000000000001'),
 ('f2000000-0000-4000-8000-000000000002'),
 ('f2000000-0000-4000-8000-000000000003');

do $$
declare t text;
begin
 foreach t in array array['deals','deal_participants','deal_offers','deal_terms','deal_decisions','deal_events'] loop
   if has_table_privilege('authenticated','public.'||t,'INSERT,UPDATE,DELETE,TRUNCATE')
      or has_table_privilege('anon','public.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then
      raise exception 'Direct graph mutation or anonymous access permitted: %',t;
   end if;
 end loop;
 if has_function_privilege('anon','public.create_deal_draft(text,text,text,bigint,text,text,timestamptz)','EXECUTE')
   or has_function_privilege('anon','public.create_deal_counteroffer(uuid,bigint,text,text,timestamptz)','EXECUTE')
   or has_function_privilege('anon','public.request_deal_decision(uuid,text,uuid,uuid,uuid,text)','EXECUTE')
   or has_function_privilege('anon','public.decide_deal_decision(uuid,text,text)','EXECUTE') then
   raise exception 'Anonymous command access permitted';
 end if;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000001',true);
select set_config('test.qde.deal',public.create_deal_draft('Fixture A',null,'USD',10000,'Scope A','Terms A')::text,true);
select set_config('test.qde.other',public.create_deal_draft('Fixture B',null,'USD',20000,'Scope B')::text,true);
select set_config('test.qde.currency',public.create_deal_draft('Currency fixture',null,'NGN')::text,true);
select public.create_deal_counteroffer(current_setting('test.qde.currency')::uuid,10000);
do $$
begin
 if (select currency from public.deals where id=current_setting('test.qde.currency')::uuid) <> 'NGN'
   or (select currency from public.deal_offers where deal_id=current_setting('test.qde.currency')::uuid) <> 'NGN' then
   raise exception 'Counteroffer failed to preserve deal currency';
 end if;
end;
$$;
select set_config('test.qde.offer',public.create_deal_counteroffer(current_setting('test.qde.deal')::uuid,12000,'USD','Counteroffer A')::text,true);
do $$
declare d uuid:=current_setting('test.qde.deal')::uuid;
begin
 if (select count(*) from public.deal_offers where deal_id=d) <> 2
   or not exists(select 1 from public.deal_offers where deal_id=d and version=1 and status='superseded')
   or not exists(select 1 from public.deal_offers where deal_id=d and version=2 and status='counteroffer')
   or not exists(select 1 from public.deal_events where deal_id=d and event_type='offer_created' and actor_id=auth.uid()) then
    raise exception 'Counteroffer transaction or audit failed';
 end if;
 begin
   update public.deals set status='agreed' where id=d;
   raise exception 'Direct agreed transition accepted';
 exception when insufficient_privilege then null;
 end;
 begin
   insert into public.deal_events(deal_id,event_type) values(d,'forged');
   raise exception 'Direct audit insertion accepted';
 exception when insufficient_privilege then null;
 end;
 begin
   perform public.request_deal_decision(d,'Cross-deal offer', (select id from public.deal_offers where deal_id=current_setting('test.qde.other')::uuid limit 1));
   raise exception 'Cross-deal offer accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
   perform public.request_deal_decision(d,'Cross-deal term',null,(select id from public.deal_terms where deal_id=current_setting('test.qde.other')::uuid limit 1));
   raise exception 'Cross-deal term accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
   perform public.request_deal_decision(d,'Unconnected identity',null,null,'f2000000-0000-4000-8000-000000000003');
   raise exception 'Unconnected decision maker accepted';
 exception when insufficient_privilege then null;
 end;
end;
$$;

-- In this version only trusted provisioning creates a participant; no public invite command.
reset role;
insert into public.deal_participants(deal_id,user_id,display_name,role) values
 (current_setting('test.qde.deal')::uuid,'f2000000-0000-4000-8000-000000000002','Synthetic participant','participant');
insert into public.deal_terms(deal_id,kind,label,visibility) values
 (current_setting('test.qde.deal')::uuid,'custom','Internal fixture','internal');
set local role authenticated;
select set_config('test.qde.decision',public.request_deal_decision(current_setting('test.qde.deal')::uuid,'Review offer',current_setting('test.qde.offer')::uuid,null,'f2000000-0000-4000-8000-000000000002')::text,true);
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000002',true);
do $$
declare d uuid:=current_setting('test.qde.deal')::uuid; decision uuid:=current_setting('test.qde.decision')::uuid;
begin
 if (select count(*) from public.deals where id in (d,current_setting('test.qde.other')::uuid)) <> 1
   or not exists(select 1 from public.deal_participants where deal_id=d and user_id=auth.uid())
   or not exists(select 1 from public.deal_decisions where id=decision)
   or exists(select 1 from public.deal_terms where deal_id=d and visibility='internal')
   or exists(select 1 from public.deal_events where deal_id=d and visibility='internal') then
   raise exception 'Participant read isolation or visibility failed';
 end if;
 begin
   perform public.create_deal_counteroffer(d,1);
   raise exception 'Participant obtained owner command';
 exception when insufficient_privilege then null;
 end;
 perform public.decide_deal_decision(decision,'approved','Fixture review');
 if not exists(select 1 from public.deal_decisions where id=decision and status='approved') then
   raise exception 'Assigned participant decision not persisted';
 end if;
 begin
   perform public.decide_deal_decision(decision,'declined');
   raise exception 'Resolved decision changed';
 exception when object_not_in_prerequisite_state then null;
 end;
end;
$$;

select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000003',true);
do $$
begin
 if exists(select 1 from public.deals where id=current_setting('test.qde.deal')::uuid)
    or exists(select 1 from public.deal_decisions where id=current_setting('test.qde.decision')::uuid) then
   raise exception 'Nonparticipant gained visibility';
 end if;
 begin
   perform public.decide_deal_decision(current_setting('test.qde.decision')::uuid,'declined');
   raise exception 'Nonparticipant decided';
 exception when insufficient_privilege then null;
 end;
end;
$$;
reset role;
do $$
begin
 if (select status from public.deals where id=current_setting('test.qde.deal')::uuid) <> 'awaiting_approval'
   or (select count(*) from public.deal_events where deal_id=current_setting('test.qde.deal')::uuid and event_type='decision_recorded') <> 1
   or exists(select 1 from public.deal_events where event_type='forged') then
   raise exception 'Decision improperly granted agreement or audit was corrupted';
 end if;
end;
$$;
update public.deals set status='cancelled' where id=current_setting('test.qde.deal')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000001',true);
do $$
begin
 begin
   perform public.create_deal_counteroffer(current_setting('test.qde.deal')::uuid,1);
   raise exception 'Cancelled deal was reopened';
 exception when object_not_in_prerequisite_state then null;
 end;
end;
$$;
reset role;
rollback;
