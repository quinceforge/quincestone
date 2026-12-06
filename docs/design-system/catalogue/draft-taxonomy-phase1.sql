-- =============================================================================
-- DRAFT, NOT A MIGRATION, DO NOT APPLY
-- =============================================================================
--
-- Catalogue taxonomy, phase 1 (additive widening) and phase 2 (audited backfill)
--
-- Status: PLANNED. The owner has NOT authorized any database change.
-- Companion document: docs/design-system/catalogue/taxonomy-reconciliation.md
--
-- This file deliberately lives outside supabase/migrations so that no migration
-- tooling, ledger or CI job picks it up. It is a reviewable sketch only.
--
-- Turning any part of this into a real migration requires, in order:
--   1. Written owner approval for the specific phase (see the decision
--      checklist in taxonomy-reconciliation.md, section 6).
--   2. A focused PR that copies the approved phase into a new file under
--      supabase/migrations with a timestamp later than every tracked migration
--      (at the time of writing the latest proposed one is 20261206043000 in
--      PR #169), plus SQL tests under supabase/tests.
--   3. A run against an isolated Quincestone environment, with evidence.
--   4. Verification that the target project name is exactly `quincestone`
--      before any production use (AGENTS.md, One Quincestone Backend).
--   5. Phase 0 (presentation mapping in Shop and Admin) DEPLOYED and VERIFIED on
--      shop.quincestone.com before phase 2 runs, because phase 2 changes the
--      values that public.commerce_catalog returns.
--
-- Never apply this together with PR #166's
-- supabase/migrations/20261206040000_commerce_canonical_departments.sql. This
-- draft is proposed to replace that migration; applying both would install two
-- normalization triggers.
--
-- Safety: the whole file runs inside one transaction, the first statement
-- raises unconditionally, and the file ends with ROLLBACK, not COMMIT. Even if
-- someone removes the guard, nothing persists.
-- =============================================================================

begin;

do $$
begin
  raise exception 'DRAFT, NOT A MIGRATION, DO NOT APPLY (docs/design-system/catalogue/draft-taxonomy-phase1.sql)';
end
$$;

-- =============================================================================
-- PHASE 1: ADDITIVE. Accept legacy and canonical collection keys side by side.
-- No row changes. Old writers (Admin #163 RPC, seeds) keep working unchanged.
-- =============================================================================

-- 1.0 Preflight: the constraint must be exactly the one created inline on
-- main (supabase/migrations/20260907205712_commerce_platform_godmode.sql:4,
-- auto-named commerce_products_collection_check), and no row may already use
-- a key outside it. Abort rather than guess if either is false, for example
-- because #166's migration was applied somewhere.
do $$
declare
  current_def text;
  unexpected text;
begin
  select pg_get_constraintdef(c.oid)
    into current_def
    from pg_constraint c
   where c.conrelid = 'public.commerce_products'::regclass
     and c.conname = 'commerce_products_collection_check';

  if current_def is null then
    raise exception 'commerce_products_collection_check is missing; reconcile the migration ledger first';
  end if;

  if current_def not like '%''companion''%'
     or current_def not like '%''home-outdoor''%'
     or current_def like '%''pet''%' then
    raise exception 'Unexpected collection constraint, reconcile before phase 1: %', current_def;
  end if;

  select string_agg(distinct p.collection, ', ' order by p.collection)
    into unexpected
    from public.commerce_products p
   where p.collection not in ('travel', 'drive', 'companion', 'home-outdoor');

  if unexpected is not null then
    raise exception 'Rows already use keys outside the main constraint: %', unexpected;
  end if;

  raise notice 'phase 1 preflight ok; replacing constraint: %', current_def;
end
$$;

-- 1.1 One canonical alias rule, defined once in the database. Every later
-- database consumer (trigger, backfill, draft RPC rebased from #167) calls this
-- instead of repeating the CASE expression. Department grouping (Living, etc.)
-- is presentation and is intentionally NOT modelled here (Option A).
create or replace function private.commerce_collection_canonical(value text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case value
           when 'companion'    then 'pet'
           when 'home-outdoor' then 'home'
           else value
         end
$$;

revoke all on function private.commerce_collection_canonical(text)
  from public, anon, authenticated, service_role;

comment on function private.commerce_collection_canonical(text) is
  'Taxonomy phase 1 (DRAFT): legacy collection alias -> canonical storage key. companion -> pet, home-outdoor -> home. Identity for every other value.';

-- 1.2 Widen the check constraint. Legacy keys stay accepted until phase 3.
-- 'tech' is added here because adding a key is cheap and additive; whether to
-- also add 'personal-care' now is an owner decision (checklist item D5).
-- Department keys such as 'living' are deliberately NOT accepted: a department
-- is never a storage value.
alter table public.commerce_products
  drop constraint commerce_products_collection_check;

alter table public.commerce_products
  add constraint commerce_products_collection_check
  check (collection in (
    -- legacy keys, accepted until phase 3
    'companion', 'home-outdoor',
    -- canonical storage keys
    'drive', 'home', 'pet', 'travel', 'work', 'tech'
  ))
  not valid;

-- In a real migration this VALIDATE can move to its own transaction so the
-- table scan runs under SHARE UPDATE EXCLUSIVE instead of ACCESS EXCLUSIVE.
-- The table is small (10 seeded rows on main), so one transaction is acceptable.
alter table public.commerce_products
  validate constraint commerce_products_collection_check;

comment on constraint commerce_products_collection_check on public.commerce_products is
  'Taxonomy phase 1 (DRAFT): legacy companion/home-outdoor plus canonical drive, home, pet, travel, work, tech. Departments (drive, living, travel, work, tech) are presentation only and never stored.';

-- 1.3 Postcondition.
do $$
declare
  new_def text;
begin
  select pg_get_constraintdef(c.oid)
    into new_def
    from pg_constraint c
   where c.conrelid = 'public.commerce_products'::regclass
     and c.conname = 'commerce_products_collection_check'
     and c.convalidated;

  if new_def is null
     or new_def not like '%''tech''%'
     or new_def not like '%''companion''%'
     or new_def like '%''living''%' then
    raise exception 'phase 1 postcondition failed: %', coalesce(new_def, '<missing or not validated>');
  end if;
end
$$;

-- Phase 1 rollback sketch (separate, owner-approved migration; only valid while
-- no row uses home, pet, work or tech):
--
--   do $$ begin
--     if exists (select 1 from public.commerce_products
--                 where collection not in ('travel','drive','companion','home-outdoor')) then
--       raise exception 'rows use phase 1 keys; roll back phase 2 or reclassify first';
--     end if;
--   end $$;
--   alter table public.commerce_products drop constraint commerce_products_collection_check;
--   alter table public.commerce_products add constraint commerce_products_collection_check
--     check (collection in ('travel','drive','companion','home-outdoor'));
--   drop function if exists private.commerce_collection_canonical(text);


-- =============================================================================
-- PHASE 2: BACKFILL. Remap legacy keys to canonical keys with one audit event
-- per product, and normalize legacy writes from older clients from now on.
-- Product ids, slugs, SKUs, variants, media, QA, content and publication state
-- are untouched. Requires phase 1.
-- =============================================================================

-- 2.0 Block concurrent writes to products for the duration of this short
-- transaction. Reads (Shop catalogue, Admin lists) continue.
lock table public.commerce_products in share row exclusive mode;

-- 2.1 Preflight: the existing BEFORE UPDATE publication triggers fire on every
-- row the backfill touches (main: commerce_product_publish_gate,
-- godmode.sql:41-43; proposed in #169: commerce_private_media_publish_gate).
-- They are NOT bypassed. If a published or active legacy row would fail the
-- launch gate, stop and name it, so the owner resolves it explicitly.
do $$
declare
  blocked text;
begin
  select string_agg(p.slug, ', ' order by p.slug)
    into blocked
    from public.commerce_products p
   where p.collection in ('companion', 'home-outdoor')
     and (p.lifecycle_status = 'active'
          or p.merchandising_status = 'published'
          or p.publication_state = 'published')
     and not private.commerce_product_launch_ready(p.id);

  if blocked is not null then
    raise exception 'Publication gate would reject the remap for: %. Resolve these products first; do not disable triggers.', blocked;
  end if;
end
$$;

-- 2.2 Freeze the plan so the audit trail and postconditions refer to exactly
-- the rows that were remapped.
create temporary table taxonomy_phase2_plan on commit drop as
select p.id,
       p.slug,
       p.collection                                        as from_collection,
       private.commerce_collection_canonical(p.collection) as to_collection
  from public.commerce_products p
 where p.collection in ('companion', 'home-outdoor');

do $$
declare
  r record;
begin
  for r in
    select from_collection, to_collection, count(*) as n
      from taxonomy_phase2_plan
     group by 1, 2
     order by 1
  loop
    raise notice 'phase 2 plan: % -> % (% rows)', r.from_collection, r.to_collection, r.n;
  end loop;
end
$$;

-- 2.3 Normalize legacy writes from older clients (for example #163's draft
-- RPC, which only accepts drive/home-outdoor/companion/travel). Each rewrite is
-- audited so phase 4 can prove that no legacy writer remains before the
-- trigger is removed.
--
-- Trigger name ordering: BEFORE ROW triggers fire alphabetically, so
-- commerce_collection_normalize runs before commerce_private_media_publish_gate
-- (#169), commerce_product_publish_gate (main), commerce_product_publish_gate_v2
-- (migrations_pending) and commerce_products_updated_at (main). CHECK
-- constraints are evaluated after BEFORE triggers, so phase 3 can narrow the
-- constraint while legacy input still succeeds.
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
    insert into public.commerce_audit_events
      (actor_user_id, action, resource_type, resource_id, metadata)
    values
      (auth.uid(), 'product.collection.normalized', 'product', new.id::text,
       jsonb_build_object(
         'from', new.collection,
         'to', canonical,
         'operation', lower(tg_op),
         'change', 'taxonomy-phase-2'));
    new.collection := canonical;
  end if;
  return new;
end;
$$;

revoke all on function private.commerce_normalize_collection()
  from public, anon, authenticated, service_role;

drop trigger if exists commerce_collection_normalize on public.commerce_products;

create trigger commerce_collection_normalize
  before insert or update of collection on public.commerce_products
  for each row execute function private.commerce_normalize_collection();

-- 2.4 Backfill. The trigger above also fires, but the new value is already
-- canonical, so it writes no second audit event. Note: the main updated_at
-- trigger (godmode.sql:38) bumps updated_at on each remapped row, which
-- invalidates optimistic-concurrency versions held by open Admin edit forms
-- (#165 commerce_edit_product_draft expected_version). Run in an agreed window.
update public.commerce_products p
   set collection = plan.to_collection
  from taxonomy_phase2_plan plan
 where p.id = plan.id
   and p.collection = plan.from_collection;

-- 2.5 One audit event per remapped product. actor_user_id is null because the
-- actor is the approved migration; the approving owner and PR are recorded in
-- the release evidence, and the change tag links the two.
insert into public.commerce_audit_events
  (actor_user_id, action, resource_type, resource_id, metadata)
select null,
       'product.collection.remapped',
       'product',
       plan.id::text,
       jsonb_build_object(
         'from', plan.from_collection,
         'to', plan.to_collection,
         'slug', plan.slug,
         'change', 'taxonomy-phase-2')
  from taxonomy_phase2_plan plan;

-- 2.6 One summary event for the catalogue.
insert into public.commerce_audit_events
  (actor_user_id, action, resource_type, resource_id, metadata)
select null,
       'catalogue.taxonomy.backfilled',
       'catalogue',
       'commerce_products.collection',
       jsonb_build_object(
         'change', 'taxonomy-phase-2',
         'rules', jsonb_build_object('companion', 'pet', 'home-outdoor', 'home'),
         'remapped', (select count(*) from taxonomy_phase2_plan));

-- 2.7 Postconditions.
do $$
declare
  planned integer;
  remaining integer;
  mismatched integer;
  audited integer;
begin
  select count(*) into planned from taxonomy_phase2_plan;

  select count(*) into remaining
    from public.commerce_products
   where collection in ('companion', 'home-outdoor');

  select count(*) into mismatched
    from taxonomy_phase2_plan plan
    join public.commerce_products p on p.id = plan.id
   where p.collection is distinct from plan.to_collection
      or p.slug is distinct from plan.slug;

  select count(*) into audited
    from public.commerce_audit_events e
   where e.action = 'product.collection.remapped'
     and e.metadata ->> 'change' = 'taxonomy-phase-2';

  if remaining <> 0 then
    raise exception 'legacy keys remain after backfill: %', remaining;
  end if;
  if mismatched <> 0 then
    raise exception 'remapped rows do not match the plan: %', mismatched;
  end if;
  if audited <> planned then
    raise exception 'audit events (%) do not match remapped rows (%)', audited, planned;
  end if;

  raise notice 'phase 2 ok: % rows remapped and audited', planned;
end
$$;

-- Phase 2 rollback sketch (separate, owner-approved migration). The trigger
-- must be dropped FIRST, otherwise it immediately rewrites the restored legacy
-- values back to canonical ones.
--
--   lock table public.commerce_products in share row exclusive mode;
--   drop trigger if exists commerce_collection_normalize on public.commerce_products;
--   drop function if exists private.commerce_normalize_collection();
--   with reverted as (
--     update public.commerce_products p
--        set collection = e.metadata ->> 'from'
--       from public.commerce_audit_events e
--      where e.action = 'product.collection.remapped'
--        and e.metadata ->> 'change' = 'taxonomy-phase-2'
--        and e.resource_id = p.id::text
--        and p.collection = e.metadata ->> 'to'
--     returning p.id, p.collection
--   )
--   insert into public.commerce_audit_events (actor_user_id, action, resource_type, resource_id, metadata)
--   select null, 'product.collection.remap_reverted', 'product', r.id::text,
--          jsonb_build_object('to', r.collection, 'change', 'taxonomy-phase-2-rollback')
--     from reverted r;
--
-- Rows written by the trigger after phase 2 ('product.collection.normalized')
-- can be reverted with the same pattern if the owner requires it. Rows created
-- natively with canonical keys stay valid under the phase 1 constraint.

-- Never commit from this file.
rollback;
