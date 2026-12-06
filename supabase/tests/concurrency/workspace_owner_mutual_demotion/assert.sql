-- Every workspace keeps exactly one owner: one demotion committed, the rival's
-- was refused (deadlock victim or owner authority lost).
do $$
declare
  r record;
  committed integer;
begin
  for r in
    select w.slug,
           count(*) filter (where wm.role = 'owner') as owners,
           count(*) as members
    from public.workspaces w
    join public.workspace_members wm on wm.workspace_id = w.id
    where w.slug like 'race-owners-%'
    group by w.slug
  loop
    if r.owners <> 1 or r.members <> 2 then
      raise exception '%: expected 1 owner of 2 members, found % owners of % members', r.slug, r.owners, r.members;
    end if;
  end loop;

  select count(*) into committed from qs_race.outcomes where test = 'owner_demotion';
  if committed <> 4 then
    raise exception 'expected exactly one committed demotion per workspace (4), found %', committed;
  end if;
end $$;
