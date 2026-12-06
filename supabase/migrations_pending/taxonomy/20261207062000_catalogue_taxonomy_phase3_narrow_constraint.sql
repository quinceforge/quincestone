-- Catalogue taxonomy phase 3: narrow the constraint to canonical keys. BLOCKED
-- until owner approval, after phase 2 has been VERIFIED in production for an
-- owner-defined period.
--
-- Requires phase 2. Not applied by the replay harness (see README).
--
-- Fails safely: if any legacy key remains, or the phase 2 normalization trigger
-- is missing (older writers would then start failing), it raises before changing
-- anything and the transaction rolls back. The whole phase is one statement so a
-- refusal leaves no partial state.
--
-- Legacy input from older writers still succeeds after this phase, because the
-- phase 2 BEFORE trigger rewrites it before the CHECK constraint is evaluated.
--
-- Rollback (separate approved migration): recreate the phase 1 constraint.

do $$
declare
  remaining text;
begin
  lock table public.commerce_products in share row exclusive mode;

  if not exists (
    select 1 from pg_trigger
     where tgrelid = 'public.commerce_products'::regclass
       and tgname = 'commerce_collection_normalize'
       and tgenabled <> 'D'
  ) then
    raise exception 'taxonomy phase 3 refused: phase 2 normalization trigger commerce_collection_normalize is not installed and enabled';
  end if;

  select string_agg(format('%s (%s)', slug, collection), ', ' order by slug) into remaining
    from public.commerce_products
   where collection in ('companion', 'home-outdoor');
  if remaining is not null then
    raise exception 'taxonomy phase 3 refused: legacy collection keys remain: %', remaining;
  end if;

  alter table public.commerce_products drop constraint commerce_products_collection_check;
  alter table public.commerce_products
    add constraint commerce_products_collection_check
    check (collection in ('drive', 'home', 'pet', 'personal_care', 'travel', 'work', 'tech'))
    not valid;
  alter table public.commerce_products validate constraint commerce_products_collection_check;

  comment on constraint commerce_products_collection_check on public.commerce_products is
    'Catalogue taxonomy phase 3: canonical drive, home, pet, personal_care, travel, work, tech. Legacy input is normalized by commerce_collection_normalize until phase 4.';
end
$$;
