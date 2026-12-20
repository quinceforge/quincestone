-- Two independent races: receipt wins, then revocation wins.
insert into auth.users (id,email) values
 ('e6200000-0000-4000-8000-000000000001','race-owner@example.invalid'),
 ('e6200000-0000-4000-8000-000000000002','race-receipt@example.invalid'),
 ('e6200000-0000-4000-8000-000000000003','race-revoke@example.invalid');
insert into public.workspaces (id,name,slug,created_by) values
 ('e6200000-0000-4000-8000-0000000000a1','App membership race','app-membership-race','e6200000-0000-4000-8000-000000000001');
insert into public.workspace_members (workspace_id,user_id,role) values
 ('e6200000-0000-4000-8000-0000000000a1','e6200000-0000-4000-8000-000000000002','member'),
 ('e6200000-0000-4000-8000-0000000000a1','e6200000-0000-4000-8000-000000000003','member');
create schema edge_app_race;
create table edge_app_race.proofs (proof text primary key);
grant usage on schema edge_app_race to service_role;
grant insert,select on edge_app_race.proofs to service_role;
-- Advisory locks signal that the opposing row lock is already held.
create function edge_app_race.wait_signal(k integer) returns void language plpgsql as $$
begin
 for n in 1..1000 loop
  if exists(select 1 from pg_locks where locktype='advisory' and classid=0 and objid=k::oid and granted) then return; end if;
  perform pg_sleep(0.01);
 end loop;
 raise exception 'race signal missing: %',k;
end $$;
create function edge_app_race.wait_proof(p text) returns void language plpgsql as $$
begin
 for n in 1..1000 loop
  if exists(select 1 from edge_app_race.proofs where proof=p) then return; end if;
  perform pg_sleep(0.01);
 end loop;
 raise exception 'race proof missing: %',p;
end $$;
