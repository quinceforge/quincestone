-- Synchronization helpers for supabase/tests/concurrency. Committed by setup.sql
-- into a disposable CI database; never applied to a hosted project.
--
-- Two primitives make races real rather than lucky:
--   arrivals + wait_for_arrivals: a start barrier so every worker begins together;
--   signal + hold_until_signals: a worker that has finished its critical write
--   keeps its transaction open until a rival signals the same, or a timeout ends
--   the wait. If the code under test serializes correctly the rival is blocked on
--   a row lock and can never signal, so the holder commits after the timeout and
--   the rival then fails. If it does not serialize, both signal and both commit,
--   and assert.sql sees the broken invariant.
create schema if not exists qs_race;

create table if not exists qs_race.arrivals (
  test text not null,
  worker integer not null,
  arrived_at timestamptz not null default clock_timestamp(),
  primary key (test, worker)
);

create table if not exists qs_race.outcomes (
  test text not null,
  worker integer not null,
  outcome text not null,
  primary key (test, worker)
);

create or replace function qs_race.wait_for_arrivals(target_test text, expected integer, timeout_ms integer default 5000)
returns void
language plpgsql
as $$
declare
  deadline timestamptz := clock_timestamp() + make_interval(secs => timeout_ms / 1000.0);
begin
  while (select count(*) from qs_race.arrivals where test = target_test) < expected
    and clock_timestamp() < deadline loop
    perform pg_sleep(0.005);
  end loop;
end;
$$;

-- Session-level advisory locks are visible in pg_locks immediately, unlike rows
-- written inside an open transaction.
create or replace function qs_race.signal(signal_key integer)
returns void
language sql
as $$
  select pg_advisory_lock(signal_key::bigint);
$$;

create or replace function qs_race.hold_until_signals(key_low integer, key_high integer, expected integer, timeout_ms integer)
returns integer
language plpgsql
as $$
declare
  deadline timestamptz := clock_timestamp() + make_interval(secs => timeout_ms / 1000.0);
  seen integer;
begin
  loop
    select count(*) into seen
    from pg_locks
    where locktype = 'advisory' and granted and classid = 0 and objsubid = 1
      and objid::bigint between key_low and key_high;
    exit when seen >= expected or clock_timestamp() >= deadline;
    perform pg_sleep(0.005);
  end loop;
  return seen;
end;
$$;
