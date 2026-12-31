-- Only invoked by the loopback-gated Python harness in disposable Actions.
-- Verify current source policy and the observed hosted-style predicate.
begin;
insert into auth.users(id) values
 ('a1510000-0000-4000-8000-000000000003'), ('a1510000-0000-4000-8000-000000000004');
insert into public.workspace_members(workspace_id,user_id,role)
 values ('a1510000-0000-4000-8000-000000000011','a1510000-0000-4000-8000-000000000003','member');

-- The source policy is expected to retain its scalar subquery form.
do $policy$ begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='workspace_members'
      and policyname='workspace_members_select_member' and cmd='SELECT'
      and roles='{authenticated}'::name[] and qual like '%SELECT auth.uid()%'
      and qual like '%SELECT private.is_workspace_member%'
  ) then raise exception 'Source membership SELECT predicate changed'; end if;
end; $policy$;

\ir membership-cases.sql

-- Match the audited hosted predicate in this local transaction only.
alter policy workspace_members_select_member on public.workspace_members
 using (user_id = auth.uid() or private.is_workspace_member(workspace_id));
do $policy$ begin
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='workspace_members'
      and policyname='workspace_members_select_member' and cmd='SELECT'
      and roles='{authenticated}'::name[]
      and qual='((user_id = auth.uid()) OR private.is_workspace_member(workspace_id))'
  ) then raise exception 'Hosted-style membership predicate differs'; end if;
end; $policy$;

\ir membership-cases.sql
rollback;
