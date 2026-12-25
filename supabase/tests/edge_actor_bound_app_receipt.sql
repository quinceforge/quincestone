-- Actor-bound authenticated App receipt. Real service role, no durable fixtures.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id,email) values
 ('e6100000-0000-4000-8000-000000000001','actor-owner@example.invalid'),
 ('e6100000-0000-4000-8000-000000000002','actor-outsider@example.invalid'),
 ('e6100000-0000-4000-8000-000000000003','actor-revoked@example.invalid');
insert into public.workspaces (id,name,slug,created_by) values
 ('e6100000-0000-4000-8000-0000000000a1','Actor intake A','actor-intake-a','e6100000-0000-4000-8000-000000000001'),
 ('e6100000-0000-4000-8000-0000000000a2','Actor intake B','actor-intake-b','e6100000-0000-4000-8000-000000000002');
insert into public.workspace_members (workspace_id,user_id,role) values
 ('e6100000-0000-4000-8000-0000000000a1','e6100000-0000-4000-8000-000000000001','owner'),
 ('e6100000-0000-4000-8000-0000000000a2','e6100000-0000-4000-8000-000000000002','owner'),
 ('e6100000-0000-4000-8000-0000000000a1','e6100000-0000-4000-8000-000000000003','member')
 on conflict (workspace_id,user_id) do nothing;
insert into public.customers (id,workspace_id,full_name,email) values
 ('e6100000-0000-4000-8000-0000000000c1','e6100000-0000-4000-8000-0000000000a1','Known A','known-a@example.invalid'),
 ('e6100000-0000-4000-8000-0000000000c2','e6100000-0000-4000-8000-0000000000a2','Known B','known-b@example.invalid');
delete from public.workspace_members where workspace_id='e6100000-0000-4000-8000-0000000000a1'
 and user_id='e6100000-0000-4000-8000-000000000003';
do $$
begin
 if has_function_privilege('anon','public.edge_intake_receive_app(uuid,uuid,text,text,uuid)','EXECUTE')
 or has_function_privilege('authenticated','public.edge_intake_receive_app(uuid,uuid,text,text,uuid)','EXECUTE')
 or not has_function_privilege('service_role','public.edge_intake_receive_app(uuid,uuid,text,text,uuid)','EXECUTE') then
  raise exception 'incorrect App receipt grants';
 end if;
end $$;
set local role service_role;
do $$
declare
 ws constant uuid := 'e6100000-0000-4000-8000-0000000000a1';
 actor constant uuid := 'e6100000-0000-4000-8000-000000000001';
 denied uuid;
 known constant uuid := 'e6100000-0000-4000-8000-0000000000c1';
 foreign_customer constant uuid := 'e6100000-0000-4000-8000-0000000000c2';
 first_row record; replay_row record; known_row record;
begin
 foreach denied in array array[null::uuid,'e6100000-0000-4000-8000-000000000002'::uuid,'e6100000-0000-4000-8000-000000000003'::uuid] loop
  begin
   perform public.edge_intake_receive_app(ws,denied,'actor-denied-key-0001','Request a quote',null);
   raise exception 'expected membership denial';
  exception when sqlstate 'QE403' then null; end;
 end loop;
 begin
  perform public.edge_intake_receive_app(ws,actor,'actor-denied-key-0002','Request a quote',foreign_customer);
  raise exception 'expected cross-workspace customer denial';
 exception when sqlstate 'QE422' then null; end;
 select * into first_row from public.edge_intake_receive_app(ws,actor,'actor-valid-key-0001','Request a quote',null);
 select * into replay_row from public.edge_intake_receive_app(ws,actor,'actor-valid-key-0001','Request a quote',null);
 select * into known_row from public.edge_intake_receive_app(ws,actor,'actor-valid-key-0002','Request a quote',known);
 if first_row.state is distinct from 'received' or first_row.duplicate is distinct from false
 or replay_row.duplicate is distinct from true or replay_row.interaction_id is distinct from first_row.interaction_id
 or known_row.duplicate is distinct from false or known_row.interaction_id is not distinct from first_row.interaction_id then
  raise exception 'App receipt replay contract failed';
 end if;
 begin
  perform public.edge_intake_receive_app(ws,actor,'actor-valid-key-0001','Changed request',null);
  raise exception 'expected collision';
 exception when sqlstate 'QE409' then null; end;
end $$;
reset role;
do $$
begin
 if (select count(*) from public.interactions where workspace_id='e6100000-0000-4000-8000-0000000000a1') <> 2
 or (select count(*) from private.edge_intake_jobs j join public.interactions i on i.id=j.interaction_id
  where i.workspace_id='e6100000-0000-4000-8000-0000000000a1' and j.state='received') <> 2
 or not exists (select 1 from public.interactions where workspace_id='e6100000-0000-4000-8000-0000000000a1'
  and customer_id='e6100000-0000-4000-8000-0000000000c1' and idempotency_key='actor-valid-key-0002') then
  raise exception 'denied receipt persisted or valid receipt was incomplete';
 end if;
end $$;
rollback;
