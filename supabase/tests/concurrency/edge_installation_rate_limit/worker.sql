-- 15 requests per session per installation; \gexec runs each call as its own transaction.
set role service_role;
select format(
  'select edge_conc_rate.consume(%L, %L, 1000, 40, %s, %s)',
  'e6000000-0000-4000-8000-0000000000b1', encode(sha256(convert_to(:worker || ':' || n, 'UTF8')), 'hex'), :worker, n
) from generate_series(1, 15) n \gexec
select format(
  'select edge_conc_rate.consume(%L, %L, 25, 10000, %s, %s)',
  'e6000000-0000-4000-8000-0000000000b2', repeat('9', 64), :worker, n
) from generate_series(1, 15) n \gexec
