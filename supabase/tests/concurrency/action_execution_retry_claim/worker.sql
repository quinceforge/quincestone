\set ON_ERROR_STOP on
begin;
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select (public.claim_action_execution('e7200000-0000-4000-8000-0000000000b1')).id;
commit;
