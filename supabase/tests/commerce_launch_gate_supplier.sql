-- Launch gate supplier predicate, as restored by 20261206034000 (#164), which
-- supersedes the gate in 20260907235910. commerce_publication_authority.sql
-- covers missing, review, blocked and unmapped-second-variant suppliers; this
-- file guards against a later migration silently dropping the predicate again
-- and covers mappings that exist but are not the selected approved supplier.
-- Synthetic fixture, rolled back.
begin;

do $$ declare def text := pg_get_functiondef('private.commerce_product_launch_ready(uuid)'::regprocedure); begin
  if position('sp.is_selected' in def) = 0 or position('s.status = ''approved''' in def) = 0 then
    raise exception 'live launch gate no longer requires an approved selected supplier';
  end if;
end $$;

insert into auth.users(id, email) values ('f7000000-0000-4000-8000-000000000001', 'admin@example.invalid');
insert into public.platform_admins(user_id, role, active) values ('f7000000-0000-4000-8000-000000000001', 'admin', true);
insert into public.commerce_products(id, slug, name, collection) values
  ('f7100000-0000-4000-8000-000000000001', 'qs-synthetic-gate-supplier', 'Synthetic gate fixture', 'drive');
insert into public.commerce_product_qa(product_id, sourcing_status, exact_sku_verified, sample_status, quality_result, functional_result,
  packaging_result, media_verification, economics_approval, shipping_terms_approval, returns_warranty_approval, price_approval,
  content_approval, final_decision)
values ('f7100000-0000-4000-8000-000000000001', 'verified', true, 'approved', 'pass', 'pass', 'pass', 'approved',
  true, true, true, true, true, 'ready');
insert into public.commerce_product_content(product_id, headline, short_description)
  values ('f7100000-0000-4000-8000-000000000001', 'Synthetic', 'Synthetic');
insert into public.commerce_variants(id, product_id, sku, status, price_amount, currency) values
  ('f7200000-0000-4000-8000-000000000001', 'f7100000-0000-4000-8000-000000000001', 'QS-SYN-GATE-1', 'active', 100, 'NGN');
insert into public.commerce_product_media(product_id, asset_url, media_type, rights_status, publication_permission,
  verification_status, publication_status)
values ('f7100000-0000-4000-8000-000000000001', 'https://example.invalid/synthetic.jpg', 'product', 'approved', true, 'verified', 'published');
insert into public.commerce_suppliers(id, name, status) values
  ('f7800000-0000-4000-8000-000000000001', 'Synthetic Approved Alternate', 'approved'),
  ('f7800000-0000-4000-8000-000000000002', 'Synthetic Selected Under Review', 'review');

do $$ declare p uuid := 'f7100000-0000-4000-8000-000000000001'; begin
  insert into public.commerce_supplier_products(supplier_id, variant_id, is_selected)
    values ('f7800000-0000-4000-8000-000000000001', 'f7200000-0000-4000-8000-000000000001', false);
  if private.commerce_product_launch_ready(p) then raise exception 'unselected approved supplier accepted'; end if;
  insert into public.commerce_supplier_products(supplier_id, variant_id, is_selected)
    values ('f7800000-0000-4000-8000-000000000002', 'f7200000-0000-4000-8000-000000000001', true);
  if private.commerce_product_launch_ready(p) then raise exception 'selected supplier under review accepted beside an approved alternate'; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'f7000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
do $$ begin
  perform public.commerce_publish_product('f7100000-0000-4000-8000-000000000001');
  raise exception 'admin published without an approved selected supplier';
exception when check_violation then null; end $$;
reset role;

update public.commerce_supplier_products set is_selected = (supplier_id = 'f7800000-0000-4000-8000-000000000001')
  where variant_id = 'f7200000-0000-4000-8000-000000000001';
do $$ begin
  if not private.commerce_product_launch_ready('f7100000-0000-4000-8000-000000000001') then
    raise exception 'approved selected supplier rejected';
  end if;
end $$;

rollback;
