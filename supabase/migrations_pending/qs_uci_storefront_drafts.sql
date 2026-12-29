-- UCI-01b private draft candidate ONLY. Not part of the tracked migration ledger.
-- Assign a migration identity only after recovery qualification and owner authorization.
-- No public store, merchant entitlement, publication, domain reservation or payment.
create table public.workspace_storefront_revisions (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  revision integer not null check (revision > 0),
  template text not null check (template in ('editorial', 'compact')),
  headline text not null check (char_length(btrim(headline)) between 2 and 120),
  introduction text not null check (char_length(btrim(introduction)) between 10 and 1000),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (workspace_id, revision)
);
alter table public.workspace_storefront_revisions enable row level security;
revoke all on public.workspace_storefront_revisions from public, anon, authenticated, service_role;
grant select on public.workspace_storefront_revisions to authenticated;
grant insert (workspace_id, revision, template, headline, introduction)
  on public.workspace_storefront_revisions to authenticated;

create policy storefront_read_member on public.workspace_storefront_revisions
  for select to authenticated using ((select private.is_workspace_member(workspace_id)));
create policy storefront_append_admin on public.workspace_storefront_revisions
  for insert to authenticated with check (
    (select private.is_workspace_admin(workspace_id))
    and created_by = (select auth.uid())
    and exists (select 1 from public.workspace_business_context b
      where b.workspace_id = workspace_storefront_revisions.workspace_id)
  );

create function private.storefront_check_next_revision()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare latest_revision integer;
begin
  if auth.uid() is null or not private.is_workspace_admin(new.workspace_id) then
    raise exception 'Storefront draft write denied' using errcode = '42501';
  end if;
  if not exists (select 1 from public.workspace_business_context b where b.workspace_id = new.workspace_id) then
    raise exception 'Business profile required' using errcode = '23514';
  end if;
  select coalesce(max(r.revision), 0) into latest_revision
    from public.workspace_storefront_revisions r where r.workspace_id = new.workspace_id;
  if new.revision <> latest_revision + 1 then
    raise exception 'Storefront draft revision conflict' using errcode = '40001';
  end if;
  -- Concurrent inserts of the same next revision are resolved by the primary key.
  return new;
end;
$$;
revoke all on function private.storefront_check_next_revision() from public, anon, authenticated, service_role;
create trigger storefront_next_revision before insert on public.workspace_storefront_revisions
  for each row execute function private.storefront_check_next_revision();

comment on table public.workspace_storefront_revisions is
  'Append-only, private workspace design drafts; not an entitlement or public publication record.';
