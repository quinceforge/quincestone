-- QS-ONE-018. Read-only readiness report. Empty result is necessary, not sufficient.
-- No customer, order, product, storage object or identity rows are returned.
with required_table(relation) as (
  values ('platform_admins'), ('commerce_products'), ('commerce_product_content'),
    ('commerce_product_qa'), ('commerce_variants'), ('commerce_inventory'),
    ('commerce_product_media'), ('commerce_suppliers'), ('commerce_supplier_products'),
    ('commerce_audit_events'), ('commerce_catalog'), ('commerce_orders'),
    ('commerce_order_items'), ('commerce_payments'), ('commerce_stripe_events'),
    ('commerce_payment_reviews'), ('commerce_fulfillments'), ('commerce_refunds'), ('commerce_returns')
), required_rpc(signature, caller) as (
  values
    ('commerce_create_product_draft(text,text,text,text,text,text,text,integer)', 'authenticated'),
    ('commerce_edit_product_draft(uuid,timestamptz,text,text,text)', 'authenticated'),
    ('commerce_save_private_variant(uuid,timestamptz,uuid,text,text,integer,boolean)', 'authenticated'),
    ('commerce_record_supplier(uuid,timestamptz,text,text,text)', 'authenticated'),
    ('commerce_approve_supplier(uuid,timestamptz,uuid,text)', 'authenticated'),
    ('commerce_select_supplier(uuid,timestamptz,uuid,uuid,text,text,integer,text)', 'authenticated'),
    ('commerce_record_private_media_batch(uuid,timestamptz,text,text,jsonb)', 'authenticated'),
    ('commerce_review_private_media(uuid,timestamptz,uuid,text,text)', 'authenticated'),
    ('commerce_product_ready_for_publication(uuid)', 'authenticated'),
    ('commerce_product_review_history(uuid)', 'authenticated'),
    ('commerce_review_private_product(uuid,timestamptz,text,boolean,text)', 'authenticated'),
    ('commerce_publish_reviewed_product(uuid,timestamptz)', 'authenticated'),
    ('process_stripe_webhook_event(jsonb)', 'service_role')
), api as (
  select *, to_regprocedure('public.' || signature) as oid from required_rpc
), problems as (
  select 'missing relation' as issue, relation as object_name from required_table
    where to_regclass('public.' || relation) is null
  union all
  select 'RLS disabled', relation from required_table t join pg_class c on c.oid=to_regclass('public.' || t.relation)
    where c.relkind in ('r','p') and not c.relrowsecurity
  union all
  select 'missing RPC', signature from api where oid is null
  union all
  select 'missing execute for ' || caller, signature from api where oid is not null and not has_function_privilege(caller,oid,'EXECUTE')
  union all
  select 'unexpected public execution', signature from api where oid is not null and
    (has_function_privilege('anon',oid,'EXECUTE') or (caller='service_role' and has_function_privilege('authenticated',oid,'EXECUTE')))
  union all
  select 'missing service_role SELECT', relation from required_table t
    where relation in ('commerce_products','commerce_product_content','commerce_product_qa','commerce_variants',
      'commerce_inventory','commerce_product_media','commerce_suppliers','commerce_supplier_products',
      'commerce_orders','commerce_order_items','commerce_payments','commerce_fulfillments','commerce_returns')
    and not has_table_privilege('service_role',to_regclass('public.' || relation),'SELECT')
  union all
  select 'missing private bucket', 'commerce-product-media-private'
    where not exists (select 1 from storage.buckets where id='commerce-product-media-private' and public=false)
)
select issue,object_name from problems order by issue,object_name;
