-- Dedicated workers are intentional: deterministic synchronization instead of
-- timing alone. Other workers are idle in the standard eight-worker harness.
\if :{?worker}
select :worker = 1 as receipt_wins, :worker = 2 as receipt_challenger,
       :worker = 3 as revoke_wins, :worker = 4 as revoke_challenger \gset
\if :receipt_wins
begin;
set local role service_role;
select * from public.edge_intake_receive_app('e6200000-0000-4000-8000-0000000000a1',
 'e6200000-0000-4000-8000-000000000002','actor-race-first-key','Request a quote',null);
reset role;
select pg_advisory_xact_lock(620001);
select edge_app_race.wait_proof('revocation-blocked');
commit;
\elif :receipt_challenger
select edge_app_race.wait_signal(620001);
set lock_timeout='250ms';
do $$
begin
 begin
  delete from public.workspace_members where workspace_id='e6200000-0000-4000-8000-0000000000a1'
   and user_id='e6200000-0000-4000-8000-000000000002';
  raise exception 'revocation did not wait for the receipt';
 exception when lock_not_available then
  insert into edge_app_race.proofs values ('revocation-blocked');
 end;
end $$;
reset lock_timeout;
delete from public.workspace_members where workspace_id='e6200000-0000-4000-8000-0000000000a1'
 and user_id='e6200000-0000-4000-8000-000000000002';
\elif :revoke_wins
begin;
delete from public.workspace_members where workspace_id='e6200000-0000-4000-8000-0000000000a1'
 and user_id='e6200000-0000-4000-8000-000000000003';
select pg_advisory_xact_lock(620002);
select edge_app_race.wait_proof('receipt-blocked');
commit;
\elif :revoke_challenger
select edge_app_race.wait_signal(620002);
set role service_role;
set lock_timeout='250ms';
do $$
begin
 begin
  perform public.edge_intake_receive_app('e6200000-0000-4000-8000-0000000000a1',
   'e6200000-0000-4000-8000-000000000003','actor-race-denied-key','Request a quote',null);
  raise exception 'receipt did not wait for revocation';
 exception when lock_not_available then
  insert into edge_app_race.proofs values ('receipt-blocked');
 end;
end $$;
reset lock_timeout;
do $$
begin
 begin
  perform public.edge_intake_receive_app('e6200000-0000-4000-8000-0000000000a1',
   'e6200000-0000-4000-8000-000000000003','actor-race-denied-key','Request a quote',null);
  raise exception 'revoked receipt not denied';
 exception when sqlstate 'QE403' then
  insert into edge_app_race.proofs values ('receipt-denied');
 end;
end $$;
reset role;
\endif
\endif
