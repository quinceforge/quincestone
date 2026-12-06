-- Each worker is a separate session (own session_id) of the invited user. After a
-- successful accept it holds its transaction open until another worker also
-- succeeds (or 1.5 seconds pass), so concurrent acceptances overlap.
select format('b4000000-0000-4000-8000-%s', lpad(:worker::text, 12, '0')) as session_id,
       76000 + :worker as my_signal \gset

insert into qs_race.arrivals (test, worker) values ('invitation_single_use', :worker);
select qs_race.wait_for_arrivals('invitation_single_use', 8);

begin;
select set_config('request.jwt.claims',
  json_build_object('sub', 'a4000000-0000-4000-8000-000000000002', 'role', 'authenticated', 'aal', 'aal1', 'session_id', :'session_id')::text, true);
set local role authenticated;
select * from public.accept_workspace_invitation('race-invitation-token-0123456789abcdefghijklmnop');
reset role;
select qs_race.signal(:my_signal);
select qs_race.hold_until_signals(76001, 76008, 2, 1500);
commit;

insert into qs_race.outcomes (test, worker, outcome) values ('invitation_single_use', :worker, 'accepted');
