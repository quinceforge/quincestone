\set ON_ERROR_STOP on
do $$ begin
 if not exists(select 1 from public.action_executions where id='e7200000-0000-4000-8000-0000000000b1' and status='running' and attempt_count=2 and next_retry_at is null) then
  raise exception 'concurrent retry was not claimed exactly once';
 end if;
end $$;
