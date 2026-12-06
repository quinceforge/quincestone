-- Shared helpers for SQL tests. Included with \ir inside a test transaction that
-- ends in ROLLBACK, so the qs_test schema never persists. Not a test by itself.
create schema qs_test;
grant usage on schema qs_test to anon, authenticated;

-- Impersonate a Supabase Auth access token. The claims mirror what PostgREST
-- receives from Supabase Auth: sub, role, aal and session_id.
create function qs_test.act_as(uid uuid, session uuid default null, assurance text default 'aal1')
returns void
language sql
as $$
  select set_config(
    'request.jwt.claims',
    json_build_object(
      'sub', uid,
      'role', 'authenticated',
      'aal', assurance,
      'session_id', coalesce(session, uid)
    )::text,
    true
  );
$$;

-- Runs stmt as the current role and requires it to fail with the given SQLSTATE.
create function qs_test.expect_error(stmt text, expected_state text, label text)
returns void
language plpgsql
as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlstate = expected_state then
      return;
    end if;
    raise exception '%: expected SQLSTATE %, got %: %', label, expected_state, sqlstate, sqlerrm;
  end;
  raise exception '%: expected SQLSTATE %, but the statement succeeded', label, expected_state;
end;
$$;

-- Requires a boolean to hold.
create function qs_test.check(condition boolean, label text)
returns void
language plpgsql
as $$
begin
  if condition is distinct from true then
    raise exception 'assertion failed: %', label;
  end if;
end;
$$;

grant execute on all functions in schema qs_test to anon, authenticated;
