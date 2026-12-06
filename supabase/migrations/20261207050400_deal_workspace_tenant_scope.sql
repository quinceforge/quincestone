-- Tenant scope for public.deals.workspace_id.
--
-- The deal policies from 20260915001453 authorize by creator_id/owner_id only, so
-- an authenticated user could insert or update a deal whose workspace_id names a
-- workspace they do not belong to (found by supabase/tests/workspace_tenant_isolation.sql).
-- These restrictive policies require membership of the named workspace whenever
-- workspace_id is set. They narrow access only; open PR #161 (deal negotiation
-- authority) can revoke browser DML on top of them without conflict.

drop policy if exists deals_workspace_scope_insert on public.deals;
create policy deals_workspace_scope_insert
  on public.deals
  as restrictive
  for insert
  to authenticated
  with check (workspace_id is null or (select private.is_workspace_member(workspace_id)));

drop policy if exists deals_workspace_scope_update on public.deals;
create policy deals_workspace_scope_update
  on public.deals
  as restrictive
  for update
  to authenticated
  using (workspace_id is null or (select private.is_workspace_member(workspace_id)))
  with check (workspace_id is null or (select private.is_workspace_member(workspace_id)));
