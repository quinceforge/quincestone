-- QS-PROD-006: read-only pre-release production baseline guard.
-- Execute manually against the intended production database ONLY after
-- confirming the project reference. No writes or migrations are performed.
-- This deliberately fails closed if the audited baseline has changed.
begin transaction isolation level repeatable read read only;
do $guard$
declare
  migrations_count bigint;
  products_count bigint;
  orders_count bigint;
  payments_count bigint;
  legacy_count bigint;
  variants_count bigint;
  content_count bigint;
  qa_count bigint;
  missing_links bigint;
begin
  select count(*) into migrations_count from supabase_migrations.schema_migrations;
  select count(*) into products_count from public.commerce_products;
  select count(*) into orders_count from public.commerce_orders;
  select count(*) into payments_count from public.commerce_payments;
  select count(*) into variants_count from public.commerce_variants;
  select count(*) into content_count from public.commerce_product_content;
  select count(*) into qa_count from public.commerce_product_qa;
  select count(*) into legacy_count from public.commerce_products
    where collection in ('drive','travel','companion','home-outdoor')
      and publication_state='private';
  select
    (select count(*) from public.commerce_variants v left join public.commerce_products p on p.id=v.product_id where p.id is null)
    + (select count(*) from public.commerce_product_content c left join public.commerce_products p on p.id=c.product_id where p.id is null)
    + (select count(*) from public.commerce_product_qa q left join public.commerce_products p on p.id=q.product_id where p.id is null)
  into missing_links;
  if migrations_count <> 62 or products_count <> 20 or legacy_count <> 20
     or orders_count <> 0 or payments_count <> 0
     or variants_count <> 10 or content_count <> 11 or qa_count <> 10
     or missing_links <> 0 then
    raise exception 'QS-PROD-006 baseline drift: migrations %, products %, private legacy %, orders %, payments %, variants %, content %, qa %, orphan links %',
      migrations_count,products_count,legacy_count,orders_count,payments_count,variants_count,content_count,qa_count,missing_links;
  end if;
  if to_regclass('public.commerce_stripe_events') is not null
     or to_regprocedure('public.process_stripe_webhook_event(jsonb)') is not null then
    raise exception 'QS-PROD-006 baseline drift: payment reconciliation already present';
  end if;
  raise notice 'QS-PROD-006 baseline matches audited production inventory (read only)';
end
$guard$;
commit;
