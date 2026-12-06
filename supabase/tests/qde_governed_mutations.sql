-- Ported from PR #161 (PGlite stubs) to the Supabase Postgres harness: real auth.users,
-- workspaces, roles and request.jwt.claims. Disposable database only; everything is
-- rolled back. Semantics follow 20261207030000_qde_negotiation_integrity.sql: drafts must
-- be proposed before negotiation, and assigned decisions belong to the owning team.
--   01 owner (workspace owner)  02 participant  03 unconnected  04 workspace admin
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values
 ('f2000000-0000-4000-8000-000000000001'),
 ('f2000000-0000-4000-8000-000000000002'),
 ('f2000000-0000-4000-8000-000000000003'),
 ('f2000000-0000-4000-8000-000000000004');
insert into public.workspaces(id, name, slug, created_by) values
 ('f2000000-0000-4000-8000-0000000000a1', 'QDE governed fixture', 'qde-governed-fixture', 'f2000000-0000-4000-8000-000000000001');
insert into public.workspace_members(workspace_id, user_id, role) values
 ('f2000000-0000-4000-8000-0000000000a1', 'f2000000-0000-4000-8000-000000000004', 'admin');

do $$
declare t text; f text;
begin
 foreach t in array array['deals','deal_participants','deal_offers','deal_terms','deal_decisions','deal_events'] loop
   if has_table_privilege('authenticated','public.'||t,'INSERT,UPDATE,DELETE,TRUNCATE')
      or has_table_privilege('anon','public.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then
      raise exception 'Direct graph mutation or anonymous access permitted: %',t;
   end if;
 end loop;
 foreach f in array array[
   'public.create_deal_draft(text,text,text,bigint,text,text,timestamptz,uuid)',
   'public.propose_deal(uuid)',
   'public.create_deal_counteroffer(uuid,uuid,integer,bigint,text,text,timestamptz)',
   'public.accept_deal_offer(uuid,integer)',
   'public.request_deal_decision(uuid,text,uuid,uuid,uuid,text)',
   'public.decide_deal_decision(uuid,text,text)',
   'public.invite_deal_participant(uuid,uuid,text,text,text)',
   'public.remove_deal_participant(uuid)'] loop
   if has_function_privilege('anon', f, 'EXECUTE') then raise exception 'Anonymous command access permitted: %', f; end if;
   if not has_function_privilege('authenticated', f, 'EXECUTE') then raise exception 'Authenticated command missing: %', f; end if;
 end loop;
 if to_regprocedure('public.create_deal_draft(text,text,text,bigint,text,text,timestamptz)') is not null
    or to_regprocedure('public.create_deal_counteroffer(uuid,bigint,text,text,timestamptz)') is not null then
   raise exception 'Superseded command signature still callable';
 end if;
 if has_function_privilege('authenticated', 'private.deal_actor_side(uuid,uuid)', 'EXECUTE') then
   raise exception 'Internal side resolver exposed to authenticated';
 end if;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f2000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select set_config('test.qde.deal',public.create_deal_draft('Fixture A',null,'USD',10000,'Scope A','Terms A',null,'f2000000-0000-4000-8000-0000000000a1')::text,true);
select set_config('test.qde.other',public.create_deal_draft('Fixture B',null,'USD',20000,'Scope B')::text,true);
select set_config('test.qde.currency',public.create_deal_draft('Currency fixture',null,'NGN')::text,true);
select public.propose_deal(current_setting('test.qde.currency')::uuid);
select public.create_deal_counteroffer(current_setting('test.qde.currency')::uuid,null,null,10000);
do $$
begin
 if (select currency from public.deals where id=current_setting('test.qde.currency')::uuid) <> 'NGN'
   or (select currency from public.deal_offers where deal_id=current_setting('test.qde.currency')::uuid) <> 'NGN' then
   raise exception 'Counteroffer failed to preserve deal currency';
 end if;
end;
$$;
select public.propose_deal(current_setting('test.qde.deal')::uuid);
select set_config('test.qde.offer',public.create_deal_counteroffer(current_setting('test.qde.deal')::uuid,
  (select id from public.deal_offers where deal_id=current_setting('test.qde.deal')::uuid and version=1),1,12000,'USD','Counteroffer A')::text,true);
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
   perform public.request_deal_decision(d,'Cross-deal offer', (select id from public.deal_offers where deal_id=current_setting('test.qde.other')::uuid limit 1),null,'f2000000-0000-4000-8000-000000000004');
   raise exception 'Cross-deal offer accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
   perform public.request_deal_decision(d,'Cross-deal term',null,(select id from public.deal_terms where deal_id=current_setting('test.qde.other')::uuid limit 1),'f2000000-0000-4000-8000-000000000004');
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

-- Participant provisioning goes through the owner command; the internal term is a
-- trusted-server fixture.
select public.invite_deal_participant(current_setting('test.qde.deal')::uuid,'f2000000-0000-4000-8000-000000000002','Synthetic participant');
do $$
begin
 begin
   perform public.request_deal_decision(current_setting('test.qde.deal')::uuid,'Participant as approver',current_setting('test.qde.offer')::uuid,null,'f2000000-0000-4000-8000-000000000002');
   raise exception 'Participant assigned internal authority';
 exception when insufficient_privilege then null;
 end;
end;
$$;
reset role;
insert into public.deal_terms(deal_id,kind,label,visibility) values
 (current_setting('test.qde.deal')::uuid,'custom','Internal fixture','internal');
set local role authenticated;
select set_config('test.qde.decision',public.request_deal_decision(current_setting('test.qde.deal')::uuid,'Review offer',current_setting('test.qde.offer')::uuid,null,'f2000000-0000-4000-8000-000000000004')::text,true);
select set_config('request.jwt.claims','{"sub":"f2000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$
declare d uuid:=current_setting('test.qde.deal')::uuid; decision uuid:=current_setting('test.qde.decision')::uuid;
begin
 if (select count(*) from public.deals where id in (d,current_setting('test.qde.other')::uuid)) <> 1
   or not exists(select 1 from public.deal_participants where deal_id=d and user_id=auth.uid())
   or exists(select 1 from public.deal_decisions where id=decision)
   or exists(select 1 from public.deal_terms where deal_id=d and visibility='internal')
   or exists(select 1 from public.deal_events where deal_id=d and visibility='internal') then
   raise exception 'Participant read isolation or visibility failed';
 end if;
 begin
   perform public.request_deal_decision(d,'Participant request',null,null,'f2000000-0000-4000-8000-000000000004');
   raise exception 'Participant obtained owner command';
 exception when insufficient_privilege then null;
 end;
 begin
   perform public.decide_deal_decision(decision,'approved');
   raise exception 'Participant decided internal authority';
 exception when insufficient_privilege then null;
 end;
end;
$$;

select set_config('request.jwt.claims','{"sub":"f2000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
do $$
declare decision uuid:=current_setting('test.qde.decision')::uuid;
begin
 perform public.decide_deal_decision(decision,'approved','Fixture review');
 if not exists(select 1 from public.deal_decisions where id=decision and status='approved') then
   raise exception 'Assigned decision not persisted';
 end if;
 begin
   perform public.decide_deal_decision(decision,'declined');
   raise exception 'Resolved decision changed';
 exception when object_not_in_prerequisite_state then null;
 end;
end;
$$;

select set_config('request.jwt.claims','{"sub":"f2000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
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
 -- An approval resolves authority; it never creates agreement.
 if (select status from public.deals where id=current_setting('test.qde.deal')::uuid) <> 'negotiating'
   or exists(select 1 from public.deal_offers where deal_id=current_setting('test.qde.deal')::uuid and status='accepted')
   or (select count(*) from public.deal_events where deal_id=current_setting('test.qde.deal')::uuid and event_type='decision_recorded') <> 1
   or exists(select 1 from public.deal_events where event_type='forged') then
   raise exception 'Decision improperly granted agreement or audit was corrupted';
 end if;
end;
$$;
update public.deals set status='cancelled' where id=current_setting('test.qde.deal')::uuid;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f2000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$
begin
 begin
   perform public.create_deal_counteroffer(current_setting('test.qde.deal')::uuid,current_setting('test.qde.offer')::uuid,2,1);
   raise exception 'Cancelled deal was reopened';
 exception when object_not_in_prerequisite_state then null;
 end;
end;
$$;
reset role;
do $$
begin
 begin
   update public.deals set status='negotiating' where id=current_setting('test.qde.deal')::uuid;
   raise exception 'Terminal status changed by trusted write';
 exception when check_violation then null;
 end;
end;
$$;
rollback;
