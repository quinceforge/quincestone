-- Catalogue taxonomy migration package (supabase/migrations_pending/taxonomy).
--
-- Applies phases 1 to 4 in order onto the replayed main schema inside one
-- transaction that always rolls back, and asserts compatibility at each step:
-- legacy keys stay readable, the backfill writes one audit event per product,
-- no product changes publication state, and narrowing or cleanup refuses safely
-- while a legacy key or a recent legacy write remains.
--
-- Including these files here does NOT approve them. Every phase stays BLOCKED
-- until owner approval (see supabase/migrations_pending/taxonomy/README.md).
-- Never point this at a hosted project.
\set ON_ERROR_STOP on
begin;

-- Fixture: one launch-ready, published product stored under a legacy key, so the
-- public read path and the publication triggers are exercised. Rolled back below.
insert into public.commerce_products (id, slug, name, collection)
values ('7a0e0000-0000-4000-8000-000000000001', 'taxonomy-test-published-companion', 'Taxonomy test product', 'companion');
insert into public.commerce_product_qa (product_id, sourcing_status, exact_sku_verified, sample_status, quality_result, functional_result,
  packaging_result, media_verification, economics_approval, shipping_terms_approval, returns_warranty_approval, price_approval, content_approval, final_decision)
values ('7a0e0000-0000-4000-8000-000000000001', 'verified', true, 'approved', 'pass', 'pass', 'pass', 'approved', true, true, true, true, true, 'ready');
insert into public.commerce_product_content (product_id, headline, short_description)
values ('7a0e0000-0000-4000-8000-000000000001', 'Taxonomy test headline', 'Taxonomy test description');
insert into public.commerce_variants (product_id, sku, price_amount, status)
values ('7a0e0000-0000-4000-8000-000000000001', 'TAXONOMY-TEST-SKU-1', 1000, 'active');
insert into public.commerce_product_media (product_id, asset_url, media_type, rights_status, publication_permission, verification_status, publication_status)
values ('7a0e0000-0000-4000-8000-000000000001', 'https://example.invalid/taxonomy-test.jpg', 'product', 'approved', true, 'verified', 'published');
update public.commerce_products
   set lifecycle_status = 'active', merchandising_status = 'published', publication_state = 'published'
 where id = '7a0e0000-0000-4000-8000-000000000001';

-- Baseline of every product and its relationships before any phase.
create temporary table taxonomy_baseline on commit drop as
select p.id, p.slug, p.name, p.description, p.collection, p.lifecycle_status, p.merchandising_status, p.publication_state,
       (select count(*) from public.commerce_variants v where v.product_id = p.id) as variants,
       (select count(*) from public.commerce_product_media m where m.product_id = p.id) as media,
       (select count(*) from public.commerce_product_qa q where q.product_id = p.id) as qa,
       (select count(*) from public.commerce_product_content c where c.product_id = p.id) as content
  from public.commerce_products p;

do $$
begin
  if (select count(*) from taxonomy_baseline where collection in ('companion', 'home-outdoor')) < 2 then
    raise exception 'fixture: expected legacy rows in the replayed main schema';
  end if;
  if exists (select 1 from pg_constraint where conrelid = 'public.commerce_products'::regclass
              and conname = 'commerce_products_collection_check' and pg_get_constraintdef(oid) like '%''pet''%') then
    raise exception 'fixture: main constraint already accepts pet; the package assumes main''s legacy constraint';
  end if;
end $$;

-- =============================================================================
-- Phase 1: additive constraint
-- =============================================================================
\ir ../migrations_pending/taxonomy/20261207060000_catalogue_taxonomy_phase1_additive.sql

do $$
declare
  def text := (select pg_get_constraintdef(oid) from pg_constraint
                where conrelid = 'public.commerce_products'::regclass and conname = 'commerce_products_collection_check' and convalidated);
begin
  if def is null then raise exception 'phase 1: constraint missing or not validated'; end if;
  if def not like '%''companion''%' or def not like '%''home-outdoor''%' or def not like '%''tech''%' or def not like '%''personal_care''%' then
    raise exception 'phase 1: unexpected constraint %', def;
  end if;
  if def like '%''living''%' then raise exception 'phase 1: department key living must never be storable'; end if;
  if (select provolatile from pg_proc where oid = 'private.commerce_collection_canonical(text)'::regprocedure) <> 'i' then
    raise exception 'phase 1: commerce_collection_canonical must be immutable';
  end if;
  if has_function_privilege('anon', 'private.commerce_collection_canonical(text)', 'execute')
     or has_function_privilege('authenticated', 'private.commerce_collection_canonical(text)', 'execute') then
    raise exception 'phase 1: API roles must not execute commerce_collection_canonical';
  end if;
  if exists (select 1 from public.commerce_products p join taxonomy_baseline b using (id) where p.collection <> b.collection) then
    raise exception 'phase 1: no row may change';
  end if;
end $$;

-- Writers (Admin uses the service role) can store legacy and canonical keys; departments and unknown keys are rejected.
savepoint phase1_writes;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
insert into public.commerce_products (slug, name, collection)
select 'taxonomy-test-accept-' || k, 'Taxonomy accept ' || k, k
  from unnest(array['companion', 'home-outdoor', 'drive', 'home', 'pet', 'personal_care', 'travel', 'work', 'tech']) k;
do $$
declare k text;
begin
  foreach k in array array['living', 'unknown', 'personal-care', 'Drive', ''] loop
    begin
      insert into public.commerce_products (slug, name, collection) values ('taxonomy-test-reject-' || md5(k), 'Taxonomy reject', k);
      raise exception 'phase 1: collection % must be rejected', k;
    exception when check_violation then null;
    end;
  end loop;
end $$;
reset role;
rollback to savepoint phase1_writes;

-- Old keys stay readable: the public catalogue still serves the legacy-keyed published product.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
begin
  if (select collection from public.commerce_catalog where slug = 'taxonomy-test-published-companion' limit 1) is distinct from 'companion' then
    raise exception 'phase 1: anon must still read the legacy-keyed published product';
  end if;
  if exists (select 1 from public.commerce_products where publication_state <> 'published') then
    raise exception 'phase 1: anon must not read private products';
  end if;
end $$;
reset role;

-- Authentication alone grants no catalogue authority.
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"7a0e0000-0000-4000-8000-0000000000aa"}', true);
do $$
begin
  begin
    insert into public.commerce_products (slug, name, collection) values ('taxonomy-test-authenticated', 'Taxonomy authenticated', 'pet');
    raise exception 'phase 1: an ordinary authenticated user must not write products';
  exception when insufficient_privilege then null;
  end;
  if exists (select 1 from public.commerce_products where publication_state <> 'published') then
    raise exception 'phase 1: an ordinary authenticated user must not read private products';
  end if;
end $$;
reset role;

-- =============================================================================
-- Phase 2: audited backfill and write normalization
-- =============================================================================
\ir ../migrations_pending/taxonomy/20261207061000_catalogue_taxonomy_phase2_audited_backfill.sql

do $$
declare
  legacy integer := (select count(*) from taxonomy_baseline where collection in ('companion', 'home-outdoor'));
begin
  if exists (select 1 from public.commerce_products where collection in ('companion', 'home-outdoor')) then
    raise exception 'phase 2: legacy keys remain';
  end if;

  -- Exactly one remap event per legacy product, matching the baseline.
  if (select count(*) from public.commerce_audit_events where action = 'product.collection.remapped') <> legacy then
    raise exception 'phase 2: expected % remap events', legacy;
  end if;
  if exists (
    select 1 from taxonomy_baseline b
     where b.collection in ('companion', 'home-outdoor')
       and (select count(*) from public.commerce_audit_events e
             where e.action = 'product.collection.remapped' and e.resource_type = 'product' and e.resource_id = b.id::text
               and e.metadata ->> 'from' = b.collection
               and e.metadata ->> 'to' = case b.collection when 'companion' then 'pet' else 'home' end
               and e.metadata ->> 'slug' = b.slug) <> 1
  ) then
    raise exception 'phase 2: every legacy product needs exactly one matching remap event';
  end if;
  if (select (metadata ->> 'remapped')::int from public.commerce_audit_events where action = 'catalogue.taxonomy.backfilled') <> legacy then
    raise exception 'phase 2: summary event must count % remapped products', legacy;
  end if;
  if exists (select 1 from public.commerce_audit_events where action = 'product.collection.normalized') then
    raise exception 'phase 2: the backfill must not also write normalization events';
  end if;

  -- Same products, same relationships, same publication state; only the key changed.
  if (select count(*) from public.commerce_products) <> (select count(*) from taxonomy_baseline) then
    raise exception 'phase 2: product count changed';
  end if;
  if exists (
    select 1 from taxonomy_baseline b
    left join public.commerce_products p using (id)
     where p.id is null
        or p.slug is distinct from b.slug or p.name is distinct from b.name or p.description is distinct from b.description
        or p.lifecycle_status is distinct from b.lifecycle_status
        or p.merchandising_status is distinct from b.merchandising_status
        or p.publication_state is distinct from b.publication_state
        or p.collection is distinct from private.commerce_collection_canonical(b.collection)
        or (select count(*) from public.commerce_variants v where v.product_id = b.id) <> b.variants
        or (select count(*) from public.commerce_product_media m where m.product_id = b.id) <> b.media
        or (select count(*) from public.commerce_product_qa q where q.product_id = b.id) <> b.qa
        or (select count(*) from public.commerce_product_content c where c.product_id = b.id) <> b.content
  ) then
    raise exception 'phase 2: a product changed beyond its collection key';
  end if;
end $$;

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
begin
  if (select collection from public.commerce_catalog where slug = 'taxonomy-test-published-companion' limit 1) is distinct from 'pet' then
    raise exception 'phase 2: the published product must stay public and now read pet';
  end if;
end $$;
reset role;

-- Older writers that still send legacy keys keep working; each rewrite is audited.
savepoint phase2_writes;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
insert into public.commerce_products (id, slug, name, collection)
values ('7a0e0000-0000-4000-8000-000000000002', 'taxonomy-test-legacy-insert', 'Taxonomy legacy insert', 'companion');
update public.commerce_products set collection = 'home-outdoor' where slug = 'smart-bird-feeder-camera';
reset role;
do $$
begin
  if (select collection from public.commerce_products where id = '7a0e0000-0000-4000-8000-000000000002') <> 'pet'
     or (select collection from public.commerce_products where slug = 'smart-bird-feeder-camera') <> 'home' then
    raise exception 'phase 2: legacy writes must be normalized';
  end if;
  if (select count(*) from public.commerce_audit_events
       where action = 'product.collection.normalized' and metadata ->> 'api_role' = 'service_role'
         and ((resource_id = '7a0e0000-0000-4000-8000-000000000002' and metadata ->> 'operation' = 'insert' and metadata ->> 'from' = 'companion' and metadata ->> 'to' = 'pet')
           or (metadata ->> 'operation' = 'update' and metadata ->> 'from' = 'home-outdoor' and metadata ->> 'to' = 'home'))) <> 2 then
    raise exception 'phase 2: each normalized write needs one audit event naming the writer';
  end if;
end $$;
rollback to savepoint phase2_writes;

-- =============================================================================
-- Phase 3: narrowing refuses safely while a legacy key remains
-- =============================================================================
savepoint phase3_refusal_legacy_row;
alter table public.commerce_products disable trigger commerce_collection_normalize;
insert into public.commerce_products (slug, name, collection) values ('taxonomy-test-stray-legacy', 'Taxonomy stray legacy', 'companion');
alter table public.commerce_products enable trigger commerce_collection_normalize;
\set ON_ERROR_STOP off
\ir ../migrations_pending/taxonomy/20261207062000_catalogue_taxonomy_phase3_narrow_constraint.sql
\set refusal_failed :ERROR
\set refusal_message :LAST_ERROR_MESSAGE
\set ON_ERROR_STOP on
rollback to savepoint phase3_refusal_legacy_row;
select set_config('taxonomy_test.failed', :'refusal_failed', true), set_config('taxonomy_test.message', :'refusal_message', true);
do $$
begin
  if current_setting('taxonomy_test.failed') <> 'true'
     or current_setting('taxonomy_test.message') not like 'taxonomy phase 3 refused: legacy collection keys remain: taxonomy-test-stray-legacy (companion)%' then
    raise exception 'phase 3 must refuse while a legacy key remains, got: %', current_setting('taxonomy_test.message');
  end if;
  if (select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.commerce_products'::regclass
       and conname = 'commerce_products_collection_check') not like '%''companion''%' then
    raise exception 'phase 3 refusal must leave the phase 1 constraint in place';
  end if;
end $$;

savepoint phase3_refusal_no_trigger;
drop trigger commerce_collection_normalize on public.commerce_products;
\set ON_ERROR_STOP off
\ir ../migrations_pending/taxonomy/20261207062000_catalogue_taxonomy_phase3_narrow_constraint.sql
\set refusal_failed :ERROR
\set refusal_message :LAST_ERROR_MESSAGE
\set ON_ERROR_STOP on
rollback to savepoint phase3_refusal_no_trigger;
select set_config('taxonomy_test.failed', :'refusal_failed', true), set_config('taxonomy_test.message', :'refusal_message', true);
do $$
begin
  if current_setting('taxonomy_test.failed') <> 'true'
     or current_setting('taxonomy_test.message') not like 'taxonomy phase 3 refused: phase 2 normalization trigger%' then
    raise exception 'phase 3 must refuse without the phase 2 trigger, got: %', current_setting('taxonomy_test.message');
  end if;
end $$;

\ir ../migrations_pending/taxonomy/20261207062000_catalogue_taxonomy_phase3_narrow_constraint.sql

do $$
declare
  def text := (select pg_get_constraintdef(oid) from pg_constraint
                where conrelid = 'public.commerce_products'::regclass and conname = 'commerce_products_collection_check' and convalidated);
begin
  if def is null or def like '%''companion''%' or def like '%''home-outdoor''%' or def not like '%''personal_care''%' or def not like '%''tech''%' then
    raise exception 'phase 3: unexpected constraint %', def;
  end if;
end $$;

-- Legacy input still succeeds through the trigger; a raw legacy key without it is rejected.
savepoint phase3_writes;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
insert into public.commerce_products (slug, name, collection) values ('taxonomy-test-phase3-legacy', 'Taxonomy phase 3 legacy', 'home-outdoor');
do $$
begin
  if (select collection from public.commerce_products where slug = 'taxonomy-test-phase3-legacy') <> 'home' then
    raise exception 'phase 3: legacy input must still be normalized';
  end if;
  begin
    insert into public.commerce_products (slug, name, collection) values ('taxonomy-test-phase3-living', 'Taxonomy phase 3 living', 'living');
    raise exception 'phase 3: living must be rejected';
  exception when check_violation then null;
  end;
end $$;
reset role;
alter table public.commerce_products disable trigger commerce_collection_normalize;
do $$
begin
  insert into public.commerce_products (slug, name, collection) values ('taxonomy-test-phase3-raw', 'Taxonomy phase 3 raw', 'companion');
  raise exception 'phase 3: a raw legacy key must be rejected by the narrowed constraint';
exception when check_violation then null;
end $$;
rollback to savepoint phase3_writes;

-- =============================================================================
-- Phase 4: cleanup refuses while legacy writes are recent
-- =============================================================================
savepoint phase4_refusal;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
insert into public.commerce_products (slug, name, collection) values ('taxonomy-test-phase4-legacy', 'Taxonomy phase 4 legacy', 'companion');
reset role;
\set ON_ERROR_STOP off
\ir ../migrations_pending/taxonomy/20261207063000_catalogue_taxonomy_phase4_cleanup.sql
\set refusal_failed :ERROR
\set refusal_message :LAST_ERROR_MESSAGE
\set ON_ERROR_STOP on
rollback to savepoint phase4_refusal;
select set_config('taxonomy_test.failed', :'refusal_failed', true), set_config('taxonomy_test.message', :'refusal_message', true);
do $$
begin
  if current_setting('taxonomy_test.failed') <> 'true'
     or current_setting('taxonomy_test.message') not like 'taxonomy phase 4 refused: 1 legacy collection writes were normalized%' then
    raise exception 'phase 4 must refuse after a recent legacy write, got: %', current_setting('taxonomy_test.message');
  end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.commerce_products'::regclass and tgname = 'commerce_collection_normalize') then
    raise exception 'phase 4 refusal must keep the normalization trigger';
  end if;
end $$;

\ir ../migrations_pending/taxonomy/20261207063000_catalogue_taxonomy_phase4_cleanup.sql

do $$
begin
  if exists (select 1 from pg_trigger where tgrelid = 'public.commerce_products'::regclass and tgname = 'commerce_collection_normalize')
     or to_regprocedure('private.commerce_normalize_collection()') is not null then
    raise exception 'phase 4: normalization trigger and function must be removed';
  end if;
  if to_regprocedure('private.commerce_collection_canonical(text)') is null then
    raise exception 'phase 4: commerce_collection_canonical must remain';
  end if;
end $$;

savepoint phase4_writes;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
insert into public.commerce_products (slug, name, collection) values ('taxonomy-test-phase4-tech', 'Taxonomy phase 4 tech', 'tech');
do $$
begin
  insert into public.commerce_products (slug, name, collection) values ('taxonomy-test-phase4-companion', 'Taxonomy phase 4 companion', 'companion');
  raise exception 'phase 4: legacy keys must now be rejected';
exception when check_violation then null;
end $$;
reset role;
rollback to savepoint phase4_writes;

-- After every phase the published product is still public and nothing changed publication state.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
begin
  if (select collection from public.commerce_catalog where slug = 'taxonomy-test-published-companion' limit 1) is distinct from 'pet' then
    raise exception 'after phase 4: the published product must stay public';
  end if;
end $$;
reset role;
do $$
begin
  if exists (
    select 1 from taxonomy_baseline b join public.commerce_products p using (id)
     where p.lifecycle_status is distinct from b.lifecycle_status
        or p.merchandising_status is distinct from b.merchandising_status
        or p.publication_state is distinct from b.publication_state
  ) then
    raise exception 'after phase 4: publication state changed';
  end if;
end $$;

rollback;
