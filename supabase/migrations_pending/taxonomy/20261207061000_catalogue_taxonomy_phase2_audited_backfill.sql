-- Catalogue taxonomy phase 2: audited backfill and write normalization. BLOCKED
-- until owner approval, and until phase 0 (Shop and Admin read both legacy and
-- canonical keys) is DEPLOYED and VERIFIED, because this changes the collection
-- values public.commerce_catalog returns.
--
-- Requires phase 1. Not applied by the replay harness (see README).
--
-- Remaps companion -> pet and home-outdoor -> home with one audit event per
-- product, and from now on rewrites legacy keys from older writers (for example
-- #163's draft RPC) with one audit event per rewrite. Only the collection column
-- changes: ids, slugs, variants, media, QA, content and publication state are
-- untouched. The existing publication triggers are not disabled; they fire on
-- each remapped row and pass because no row changes publication state.
-- updated_at moves on remapped rows, so Admin edit forms open during the window
-- must reload.
--
-- Supersedes the trigger and backfill half of #166
-- (supabase/migrations/20261206040000_commerce_canonical_departments.sql), which
-- wrote no audit event. Never apply both.
--
-- Rollback (separate approved migration). Drop the trigger first, or it rewrites
-- the restored values straight back:
--   drop trigger commerce_collection_normalize on public.commerce_products;
--   drop function private.commerce_normalize_collection();
--   update public.commerce_products p set collection = e.metadata ->> 'from'
--     from public.commerce_audit_events e
--    where e.action = 'product.collection.remapped' and e.metadata ->> 'change' = 'catalogue-taxonomy-phase-2'
--      and e.resource_id = p.id::text and p.collection = e.metadata ->> 'to';
--   plus one 'product.collection.remap_reverted' audit event per restored row.

-- Block concurrent product writes for this short transaction. Reads continue.
lock table public.commerce_products in share row exclusive mode;

do $$
declare
  blocked text;
begin
  if to_regprocedure('private.commerce_collection_canonical(text)') is null
     or not exists (
       select 1 from pg_constraint
        where conrelid = 'public.commerce_products'::regclass
          and conname = 'commerce_products_collection_check'
          and pg_get_constraintdef(oid) like '%''personal_care''%'
          and pg_get_constraintdef(oid) like '%''companion''%'
     ) then
    raise exception 'taxonomy phase 2 refused: phase 1 is not applied';
  end if;

  if exists (
    select 1 from pg_trigger
     where tgrelid = 'public.commerce_products'::regclass
       and tgname = 'commerce_department_normalization'
  ) then
    raise exception 'taxonomy phase 2 refused: #166 normalization trigger commerce_department_normalization is installed; reconcile before installing a second normalizer';
  end if;

  -- The publication triggers fire on every remapped row. Name any live legacy row
  -- that would fail them instead of disabling them.
  select string_agg(slug, ', ' order by slug) into blocked
    from public.commerce_products p
   where p.collection in ('companion', 'home-outdoor')
     and (p.lifecycle_status = 'active' or p.merchandising_status = 'published' or p.publication_state = 'published')
     and not private.commerce_product_launch_ready(p.id);
  if blocked is not null then
    raise exception 'taxonomy phase 2 refused: publication gate would reject the remap for: %', blocked;
  end if;
end
$$;

create or replace function private.commerce_normalize_collection()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  canonical text := private.commerce_collection_canonical(new.collection);
begin
  if canonical is distinct from new.collection then
    insert into public.commerce_audit_events (actor_user_id, action, resource_type, resource_id, metadata)
    values (
      auth.uid(),
      'product.collection.normalized',
      'product',
      new.id::text,
      jsonb_build_object(
        'from', new.collection,
        'to', canonical,
        'operation', lower(tg_op),
        'api_role', nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
        'change', 'catalogue-taxonomy-phase-2'
      )
    );
    new.collection := canonical;
  end if;
  return new;
end;
$$;

revoke all on function private.commerce_normalize_collection() from public, anon, authenticated, service_role;

comment on function private.commerce_normalize_collection() is
  'Catalogue taxonomy phase 2: rewrites legacy collection keys to canonical keys on write and audits each rewrite. Removed in phase 4.';

-- BEFORE row triggers fire in name order, so this runs before
-- commerce_product_publish_gate and commerce_products_updated_at. CHECK
-- constraints are evaluated after BEFORE triggers, so phase 3 can narrow the
-- constraint while legacy input still succeeds.
create trigger commerce_collection_normalize
  before insert or update of collection on public.commerce_products
  for each row execute function private.commerce_normalize_collection();

-- Backfill with one audit event per remapped product, in one statement so the
-- audit rows are exactly the rows that changed. The trigger above sees an
-- already canonical value and writes no second event.
with plan as (
  select p.id, p.slug, p.collection as from_collection, private.commerce_collection_canonical(p.collection) as to_collection
    from public.commerce_products p
   where p.collection in ('companion', 'home-outdoor')
), remapped as (
  update public.commerce_products p
     set collection = plan.to_collection
    from plan
   where p.id = plan.id
  returning p.id
)
insert into public.commerce_audit_events (actor_user_id, action, resource_type, resource_id, metadata)
select null,
       'product.collection.remapped',
       'product',
       plan.id::text,
       jsonb_build_object('from', plan.from_collection, 'to', plan.to_collection, 'slug', plan.slug, 'change', 'catalogue-taxonomy-phase-2')
  from plan
  join remapped using (id);

insert into public.commerce_audit_events (actor_user_id, action, resource_type, resource_id, metadata)
select null,
       'catalogue.taxonomy.backfilled',
       'catalogue',
       'commerce_products.collection',
       jsonb_build_object(
         'change', 'catalogue-taxonomy-phase-2',
         'rules', jsonb_build_object('companion', 'pet', 'home-outdoor', 'home'),
         'remapped', (select count(*) from public.commerce_audit_events
                       where action = 'product.collection.remapped' and metadata ->> 'change' = 'catalogue-taxonomy-phase-2')
       );

-- Postconditions: no legacy key remains and every remap event matches its product.
do $$
declare
  remaining integer;
  mismatched integer;
begin
  select count(*) into remaining from public.commerce_products where collection in ('companion', 'home-outdoor');
  if remaining <> 0 then
    raise exception 'taxonomy phase 2 postcondition failed: % legacy rows remain', remaining;
  end if;

  select count(*) into mismatched
    from public.commerce_audit_events e
    left join public.commerce_products p on p.id::text = e.resource_id
   where e.action = 'product.collection.remapped'
     and e.metadata ->> 'change' = 'catalogue-taxonomy-phase-2'
     and (p.id is null or p.collection is distinct from e.metadata ->> 'to' or p.slug is distinct from e.metadata ->> 'slug');
  if mismatched <> 0 then
    raise exception 'taxonomy phase 2 postcondition failed: % remap events do not match their product', mismatched;
  end if;
end
$$;
