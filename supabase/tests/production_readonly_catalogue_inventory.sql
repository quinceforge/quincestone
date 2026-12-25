-- QS-PROD-004: read-only catalogue preservation inventory.
-- Run before and after an independently approved migration; compare outputs.
-- No personal data, product names, emails, identifiers or secrets are returned.
-- Never use this report as authorization to run a production migration.
begin transaction read only;
select collection, publication_state, lifecycle_status, count(*) as products
from public.commerce_products
group by collection, publication_state, lifecycle_status
order by collection, publication_state, lifecycle_status;

select
  (select count(*) from public.commerce_products) as products,
  (select count(*) from public.commerce_variants) as variants,
  (select count(*) from public.commerce_product_content) as content_records,
  (select count(*) from public.commerce_product_qa) as qa_records,
  (select count(*) from public.commerce_product_media) as media_records,
  (select count(*) from public.commerce_supplier_products) as supplier_links,
  (select count(*) from public.account_saved_products) as saved_links,
  (select count(*) from public.commerce_shopify_products) as shopify_links;

select
  (select count(*) from public.commerce_variants v left join public.commerce_products p on p.id=v.product_id where p.id is null) as orphan_variants,
  (select count(*) from public.commerce_product_content c left join public.commerce_products p on p.id=c.product_id where p.id is null) as orphan_content,
  (select count(*) from public.commerce_product_qa q left join public.commerce_products p on p.id=q.product_id where p.id is null) as orphan_qa,
  (select count(*) from public.commerce_product_media m left join public.commerce_products p on p.id=m.product_id where p.id is null) as orphan_media,
  (select count(*) from public.commerce_supplier_products sp left join public.commerce_variants v on v.id=sp.variant_id where v.id is null) as orphan_supplier_links;
commit;
