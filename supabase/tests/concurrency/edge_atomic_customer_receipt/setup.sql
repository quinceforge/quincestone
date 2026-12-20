-- Eight service-role workers race on one receipt and then distinct receipts
-- for the same normalized customer email. No hosted project is touched.
insert into auth.users (id, email) values ('e6100000-0000-4000-8000-000000000001', 'atomic-concurrency-owner@example.invalid');
insert into public.workspaces (id, name, slug, created_by) values
 ('e6100000-0000-4000-8000-0000000000a1', 'Atomic concurrency', 'atomic-customer-concurrency', 'e6100000-0000-4000-8000-000000000001');
insert into public.workspace_members (workspace_id, user_id, role) values
 ('e6100000-0000-4000-8000-0000000000a1', 'e6100000-0000-4000-8000-000000000001', 'owner')
 on conflict (workspace_id, user_id) do nothing;
create schema edge_conc_customer;
create table edge_conc_customer.receipts (
 worker int not null,
 phase text not null,
 interaction_id uuid not null,
 customer_id uuid not null,
 state text not null,
 duplicate boolean not null,
 primary key (worker, phase)
);
create function edge_conc_customer.receive(w int, p text) returns void language plpgsql as $$
declare r record;
begin
 select * into strict r from public.edge_intake_receive_customer(
   'e6100000-0000-4000-8000-0000000000a1',
   'e6100000-0000-4000-8000-000000000001',
   case when p = 'shared' then 'Original Customer' else 'Changed Customer' end,
   case when w % 2 = 0 then ' ATOMIC-CONCURRENT@example.invalid ' else 'atomic-concurrent@EXAMPLE.invalid' end,
   case when p = 'shared' then 'atomic-concurrent-shared-0001' else 'atomic-concurrent-worker-' || w::text end,
   'Concurrent customer quote');
 insert into edge_conc_customer.receipts values (w, p, r.interaction_id, r.customer_id, r.state, r.duplicate);
end $$;
grant usage on schema edge_conc_customer to service_role;
grant insert on edge_conc_customer.receipts to service_role;
grant execute on function edge_conc_customer.receive(int,text) to service_role;
