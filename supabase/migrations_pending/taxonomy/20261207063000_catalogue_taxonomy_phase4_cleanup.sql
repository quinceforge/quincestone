-- Catalogue taxonomy phase 4: remove legacy write normalization. BLOCKED until
-- owner approval, after an owner-defined window with no legacy writes and with
-- every writer (Admin RPCs, seeds, integrations) VERIFIED to send canonical keys.
--
-- Requires phase 3. Not applied by the replay harness (see README).
--
-- Refuses (one statement, no partial state) while the constraint still accepts a
-- legacy key, or while any 'product.collection.normalized' audit event is newer
-- than the quiet window. The window below is 30 days; the owner sets the final
-- value when approving this phase.
--
-- private.commerce_collection_canonical stays: it is immutable, not executable by
-- API roles, and remains the database definition of what a legacy key meant for
-- audit history and any rebased Admin RPC.
--
-- Rollback (separate approved migration): recreate the phase 2 trigger function
-- and trigger.

do $$
declare
  recent integer;
begin
  lock table public.commerce_products in share row exclusive mode;

  if exists (
    select 1 from pg_constraint
     where conrelid = 'public.commerce_products'::regclass
       and conname = 'commerce_products_collection_check'
       and (pg_get_constraintdef(oid) like '%''companion''%' or pg_get_constraintdef(oid) like '%''home-outdoor''%')
  ) then
    raise exception 'taxonomy phase 4 refused: the collection constraint still accepts legacy keys; apply phase 3 first';
  end if;

  select count(*) into recent
    from public.commerce_audit_events
   where action = 'product.collection.normalized'
     and created_at > now() - interval '30 days';
  if recent > 0 then
    raise exception 'taxonomy phase 4 refused: % legacy collection writes were normalized in the last 30 days', recent;
  end if;

  drop trigger if exists commerce_collection_normalize on public.commerce_products;
  drop function if exists private.commerce_normalize_collection();
end
$$;
