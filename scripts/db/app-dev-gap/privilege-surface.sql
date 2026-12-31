-- Read-only effective access comparison; no row contents or raw routine bodies.
with targets(schema_name,relation_name) as (values
 ('public','account_notification_preferences'),
 ('public','account_saved_products'),
 ('public','account_support_requests'),
 ('public','assessment_requests'),
 ('public','commerce_addresses'),
 ('public','commerce_audit_events'),
 ('public','commerce_bundle_items'),
 ('public','commerce_bundles'),
 ('public','commerce_cart_items'),
 ('public','commerce_carts'),
 ('public','commerce_customers'),
 ('public','commerce_discounts'),
 ('public','commerce_fulfillments'),
 ('public','commerce_inventory'),
 ('public','commerce_order_items'),
 ('public','commerce_orders'),
 ('public','commerce_payments'),
 ('public','commerce_product_media'),
 ('public','commerce_product_qa'),
 ('public','commerce_products'),
 ('public','commerce_refunds'),
 ('public','commerce_return_items'),
 ('public','commerce_returns'),
 ('public','commerce_supplier_products'),
 ('public','commerce_suppliers'),
 ('public','commerce_variants'),
 ('public','contact_messages'),
 ('public','customers'),
 ('public','edge_installations'),
 ('public','events'),
 ('public','human_reviews'),
 ('public','implementation_applications'),
 ('public','intelligence_traces'),
 ('public','interactions'),
 ('public','knowledge_documents'),
 ('public','operational_alerts'),
 ('public','platform_admins'),
 ('public','platform_audit_events'),
 ('public','policies'),
 ('public','workspace_business_context'),
 ('public','workspace_members'),
 ('public','workspaces')
), roles(role_name) as (values ('anon'),('authenticated'),('service_role')),
relations as (
 select t.schema_name,t.relation_name,c.oid,c.relrowsecurity,c.relforcerowsecurity
 from targets t left join pg_namespace n on n.nspname=t.schema_name
 left join pg_class c on c.relnamespace=n.oid and c.relname=t.relation_name
), privileges(priv) as (values ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER'),('MAINTAIN')),
column_privileges(priv) as (values ('SELECT'),('INSERT'),('UPDATE'),('REFERENCES')),
routines(signature) as (values
 ('private.commerce_touch_updated_at()'),
 ('private.commerce_block_unready_publish()'),
 ('public.commerce_publish_product(uuid)')
), comparison as (
 select r.schema_name||'.'||r.relation_name object_name, 'table' kind, ro.role_name,
 case when r.oid is null then 'MISSING' else
  coalesce((select string_agg(p.priv,',' order by p.priv) from privileges p
    where has_table_privilege(ro.role_name,r.oid,p.priv)),'NONE') end evidence
 from relations r cross join roles ro
 union all
 select r.schema_name||'.'||r.relation_name,'column',ro.role_name,
 case when r.oid is null then 'MISSING' else
  md5(coalesce((select string_agg(jsonb_build_array(a.attname,p.priv)::text,E'\n' order by a.attname,p.priv)
    from pg_attribute a cross join column_privileges p
    where a.attrelid=r.oid and a.attnum>0 and not a.attisdropped
      and has_column_privilege(ro.role_name,r.oid,a.attnum,p.priv)),'')) end
 from relations r cross join roles ro
 union all
 select r.schema_name||'.'||r.relation_name,'rls-policies','catalog',
 case when r.oid is null then 'MISSING' else
  md5(jsonb_build_array(r.relrowsecurity,r.relforcerowsecurity,
    (select string_agg(jsonb_build_array(p.policyname,p.permissive,p.roles,p.cmd,p.qual,p.with_check)::text,E'\n' order by p.policyname)
     from pg_policies p where p.schemaname=r.schema_name and p.tablename=r.relation_name))::text) end
 from relations r
 union all
 select r.signature,'function-execute',ro.role_name,
 case when to_regprocedure(r.signature) is null then 'MISSING'
      when has_function_privilege(ro.role_name,to_regprocedure(r.signature),'EXECUTE') then 'ALLOW' else 'DENY' end
 from routines r cross join roles ro
 union all
 select r.signature,'function-definition','catalog',
 case when to_regprocedure(r.signature) is null then 'MISSING' else
  md5(pg_get_functiondef(to_regprocedure(r.signature))) end
 from routines r
)
select object_name,kind,role_name,evidence from comparison order by object_name,kind,role_name;
