-- Catalogue taxonomy phase 1: additive constraint. BLOCKED until owner approval.
--
-- Not applied by the replay harness or by the Supabase CLI: this file lives in
-- supabase/migrations_pending/taxonomy, outside supabase/migrations. Read the
-- README in this directory before moving it.
--
-- Accepts the legacy collection keys on main (companion, home-outdoor) and the
-- canonical storage keys side by side. No row changes. Existing writers keep
-- working unchanged. Department keys such as 'living' are never stored and stay
-- rejected.
--
-- Supersedes the constraint half of #166
-- (supabase/migrations/20261206040000_commerce_canonical_departments.sql). Never
-- apply both.
--
-- Rollback (separate approved migration, only while no row uses a phase 1 key):
--   alter table public.commerce_products drop constraint commerce_products_collection_check;
--   alter table public.commerce_products add constraint commerce_products_collection_check
--     check (collection in ('travel','drive','companion','home-outdoor'));
--   drop function private.commerce_collection_canonical(text);

-- Preflight: the constraint exists and every row already satisfies the widened set.
do $$
declare
  unexpected text;
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.commerce_products'::regclass
       and conname = 'commerce_products_collection_check'
  ) then
    raise exception 'taxonomy phase 1 refused: commerce_products_collection_check is missing; reconcile the migration ledger first';
  end if;

  select string_agg(distinct collection, ', ' order by collection) into unexpected
    from public.commerce_products
   where collection not in ('companion', 'home-outdoor', 'drive', 'home', 'pet', 'personal_care', 'travel', 'work', 'tech');
  if unexpected is not null then
    raise exception 'taxonomy phase 1 refused: rows use unknown collection keys: %', unexpected;
  end if;
end
$$;

-- The one database definition of the legacy alias rule. Identity for every other value;
-- the check constraint decides which values are allowed.
create or replace function private.commerce_collection_canonical(value text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case value
           when 'companion' then 'pet'
           when 'home-outdoor' then 'home'
           else value
         end
$$;

revoke all on function private.commerce_collection_canonical(text) from public, anon, authenticated, service_role;

comment on function private.commerce_collection_canonical(text) is
  'Catalogue taxonomy: legacy collection key to canonical storage key (companion -> pet, home-outdoor -> home). Mirrors legacyCollectionAliases in @quincestone/types/catalogue-taxonomy.';

alter table public.commerce_products drop constraint commerce_products_collection_check;

alter table public.commerce_products
  add constraint commerce_products_collection_check
  check (collection in (
    'companion', 'home-outdoor',
    'drive', 'home', 'pet', 'personal_care', 'travel', 'work', 'tech'
  ))
  not valid;

alter table public.commerce_products validate constraint commerce_products_collection_check;

comment on constraint commerce_products_collection_check on public.commerce_products is
  'Catalogue taxonomy phase 1: legacy companion, home-outdoor plus canonical drive, home, pet, personal_care, travel, work, tech. Departments are presentation only and never stored.';
