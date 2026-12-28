-- Worker 1 revokes mid-race (as the workspace owner would through the Business OS);
-- workers 2-8 submit 25 requests each. \gexec runs every step as its own transaction.
select format($f$
  do $d$
  begin
    -- Wait (bounded) until the race is under way, then revoke.
    for i in 1..500 loop
      exit when (select count(*) from edge_conc_revoke.steps where complete_outcome = 'processed') >= 10;
      perform pg_sleep(0.01);
    end loop;
  end $d$
$f$) where :worker = 1 \gexec
select 'update public.edge_installations set status = ''revoked'' where id = ''e7000000-0000-4000-8000-0000000000b1'''
  where :worker = 1 \gexec
select 'insert into edge_conc_revoke.revocation values (clock_timestamp())' where :worker = 1 \gexec

set role service_role;
select format('select edge_conc_revoke.%s(%s, %s)', step, :worker, n)
from generate_series(1, 25) n
cross join unnest(array['receive', 'claim', 'complete']) with ordinality s(step, ord)
where :worker > 1
order by n, ord \gexec
