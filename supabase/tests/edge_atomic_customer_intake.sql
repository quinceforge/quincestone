-- Atomic customer receipt: actual roles, case-insensitive reuse, rollback on
-- collision, membership enforcement and browser denial. All fixtures roll back.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email) values
 ('e6000000-0000-4000-8000-000000000001', 'owner@example.invalid'),
 ('e6000000-0000-4000-8000-000000000002', 'outsider@example.invalid');
insert into public.workspaces (id, name, slug, created_by) values
 ('e6000000-0000-4000-8000-0000000000a1', 'Atomic Intake A', 'atomic-intake-a', 'e6000000-0000-4000-8000-000000000001'),
 ('e6000000-0000-4000-8000-0000000000a2', 'Atomic Intake B', 'atomic-intake-b', 'e6000000-0000-4000-8000-000000000002');
insert into public.workspace_members (workspace_id, user_id, role) values
 ('e6000000-0000-4000-8000-0000000000a1', 'e6000000-0000-4000-8000-000000000001', 'owner'),
 ('e6000000-0000-4000-8000-0000000000a2', 'e6000000-0000-4000-8000-000000000002', 'owner')
 on conflict (workspace_id, user_id) do nothing;

do $$
begin
 if has_function_privilege('anon', 'public.edge_intake_receive_customer(uuid,uuid,text,text,text,text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.edge_intake_receive_customer(uuid,uuid,text,text,text,text)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.edge_intake_receive_customer(uuid,uuid,text,text,text,text)', 'EXECUTE') then
   raise exception 'atomic receipt execution grants incorrect';
 end if;
end $$;

set local role service_role;
do $$
declare
  ws constant uuid := 'e6000000-0000-4000-8000-0000000000a1';
  actor constant uuid := 'e6000000-0000-4000-8000-000000000001';
  outsider constant uuid := 'e6000000-0000-4000-8000-000000000002';
  first_row record;
  replay_row record;
  next_row record;
begin
  select * into first_row from public.edge_intake_receive_customer(
    ws, actor, 'Customer Original', ' Customer@Example.invalid ', 'atomic-intake-key-0001', 'Request a quote');
  select * into replay_row from public.edge_intake_receive_customer(
    ws, actor, 'Different Name', 'customer@example.invalid', 'atomic-intake-key-0001', 'Request a quote');
  select * into next_row from public.edge_intake_receive_customer(
    ws, actor, 'Different Name', 'CUSTOMER@example.invalid', 'atomic-intake-key-0002', 'Another quote');
  if first_row.state is distinct from 'received' or first_row.duplicate is distinct from false
     or replay_row.duplicate is distinct from true
     or replay_row.interaction_id is distinct from first_row.interaction_id
     or replay_row.customer_id is distinct from first_row.customer_id
     or next_row.customer_id is distinct from first_row.customer_id
     or next_row.interaction_id is not distinct from first_row.interaction_id
     or next_row.duplicate is distinct from false then
    raise exception 'atomic customer reuse/replay contract failed';
  end if;
  begin
    perform public.edge_intake_receive_customer(ws, actor, 'Collision Customer', 'collision@example.invalid',
      'atomic-intake-key-0001', 'Request a quote');
    raise exception 'expected idempotency conflict';
  exception when sqlstate 'QE409' then null; end;
  begin
    perform public.edge_intake_receive_customer(ws, outsider, 'Denied Customer', 'denied@example.invalid',
      'atomic-intake-key-0003', 'Request a quote');
    raise exception 'expected membership denial';
  exception when sqlstate 'QE403' then null; end;
  begin
    perform public.edge_intake_receive_customer(ws, actor, 'Invalid Customer', 'not-an-email',
      'atomic-intake-key-0004', 'Request a quote');
    raise exception 'expected invalid customer intake';
  exception when sqlstate 'QE422' then null; end;
end $$;
reset role;

do $$
declare
  ws constant uuid := 'e6000000-0000-4000-8000-0000000000a1';
begin
  if (select count(*) from public.customers where workspace_id = ws) <> 1
     or not exists (select 1 from public.customers where workspace_id = ws and email = 'customer@example.invalid'
        and full_name = 'Customer Original')
     or (select count(*) from public.interactions where workspace_id = ws) <> 2
     or (select count(*) from private.edge_intake_jobs j join public.interactions i on i.id = j.interaction_id
        where i.workspace_id = ws and j.state = 'received') <> 2 then
    raise exception 'customer, interaction and job were not atomic or a replay changed existing data';
  end if;
end $$;

rollback;
