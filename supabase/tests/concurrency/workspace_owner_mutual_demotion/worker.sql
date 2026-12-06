-- Worker n belongs to pair (n + 1) / 2 and demotes the other owner of that pair's
-- workspace through public.set_workspace_member_role, as a real authenticated
-- session. It then holds its transaction open until its rival has also demoted
-- (or 3 seconds pass) so both critical sections overlap.
select (:worker + 1) / 2 as pair, :worker % 2 as side \gset
select format('a3000000-0000-4000-8000-%s', lpad((:pair * 10 + :side)::text, 12, '0')) as me,
       format('a3000000-0000-4000-8000-%s', lpad((:pair * 10 + 1 - :side)::text, 12, '0')) as rival,
       format('c3000000-0000-4000-8000-%s', lpad(:pair::text, 12, '0')) as ws,
       75000 + :pair * 10 + :side as my_signal,
       75000 + :pair * 10 + 1 - :side as rival_signal \gset

insert into qs_race.arrivals (test, worker) values ('owner_demotion', :worker);
select qs_race.wait_for_arrivals('owner_demotion', 8);

begin;
select set_config('request.jwt.claims',
  json_build_object('sub', :'me', 'role', 'authenticated', 'aal', 'aal1', 'session_id', :'me')::text, true);
set local role authenticated;
select public.set_workspace_member_role(:'ws', :'rival', 'admin');
reset role;
select qs_race.signal(:my_signal);
select qs_race.hold_until_signals(:rival_signal, :rival_signal, 1, 3000);
commit;

insert into qs_race.outcomes (test, worker, outcome) values ('owner_demotion', :worker, 'demoted rival');
