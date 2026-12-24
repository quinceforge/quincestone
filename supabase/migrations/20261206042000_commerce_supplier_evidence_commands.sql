-- Supplier intake and selection are private. Only administrators may approve
-- a supplier, with an explicit evidence reference; no automatic verification.
create or replace function public.commerce_record_supplier(target_product uuid,expected_version timestamptz,
 target_name text,target_platform text,evidence_note text)
returns boolean language plpgsql security definer set search_path='' as $$
declare s uuid;
begin
 perform private.commerce_lock_private_product(target_product,expected_version);
 if target_name is null or char_length(btrim(target_name)) not between 1 and 160
   or target_platform is null or char_length(btrim(target_platform)) not between 1 and 160
   or evidence_note is null or char_length(btrim(evidence_note)) not between 10 and 2000 then
   raise exception using errcode='22023',message='Supplier name, source and evidence are required';
 end if;
 -- Serialize duplicate intake across products, without inventing global supplier IDs.
 perform pg_advisory_xact_lock(hashtextextended(lower(btrim(target_name))||':'||lower(btrim(target_platform)),0));
 if exists(select 1 from public.commerce_suppliers where lower(btrim(name))=lower(btrim(target_name))
    and lower(btrim(platform))=lower(btrim(target_platform))) then
   raise exception using errcode='23505',message='Supplier already recorded';
 end if;
 insert into public.commerce_suppliers(name,platform,status,risk_notes)
   values(btrim(target_name),btrim(target_platform),'review',btrim(evidence_note)) returning id into s;
 insert into public.commerce_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
   values(auth.uid(),'supplier.recorded','supplier',s::text,jsonb_build_object('product_id',target_product,'evidence_note',btrim(evidence_note)));
 return true;
end;
$$;
revoke all on function public.commerce_record_supplier(uuid,timestamptz,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.commerce_record_supplier(uuid,timestamptz,text,text,text) to authenticated;

create or replace function public.commerce_approve_supplier(target_product uuid,expected_version timestamptz,target_supplier uuid,evidence_note text)
returns boolean language plpgsql security definer set search_path='' as $$
declare current_status text;
begin
 if auth.uid() is null or not private.is_platform_admin(auth.uid()) then
   raise exception using errcode='42501',message='Platform administrator authority required';
 end if;
 perform private.commerce_lock_private_product(target_product,expected_version);
 if evidence_note is null or char_length(btrim(evidence_note)) not between 10 and 2000 then
   raise exception using errcode='22023',message='Approval evidence is required';
 end if;
 select status into current_status from public.commerce_suppliers where id=target_supplier for update;
 if not found or current_status not in ('research','review','approved') then
   raise exception using errcode='22023',message='Supplier not eligible for approval';
 end if;
 if current_status='approved' then return true; end if;
 update public.commerce_suppliers set status='approved' where id=target_supplier;
 insert into public.commerce_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
   values(auth.uid(),'supplier.approved','supplier',target_supplier::text,jsonb_build_object('product_id',target_product,'evidence_note',btrim(evidence_note)));
 return true;
end;
$$;
revoke all on function public.commerce_approve_supplier(uuid,timestamptz,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.commerce_approve_supplier(uuid,timestamptz,uuid,text) to authenticated;

create or replace function public.commerce_select_supplier(target_product uuid,expected_version timestamptz,
 target_variant uuid,target_supplier uuid,target_supplier_sku text,target_currency text,target_cost integer,evidence_note text)
returns boolean language plpgsql security definer set search_path='' as $$
declare mapped uuid;
begin
 perform private.commerce_lock_private_product(target_product,expected_version);
 if not exists(select 1 from public.commerce_variants where id=target_variant and product_id=target_product and status<>'archived') then
   raise exception using errcode='22023',message='Variant not editable';
 end if;
 -- Lock the supplier to prevent concurrent status changes during selection.
 perform 1 from public.commerce_suppliers where id=target_supplier and status='approved' for share;
 if not found then raise exception using errcode='23514',message='Approved supplier required'; end if;
 if target_supplier_sku is null or char_length(btrim(target_supplier_sku)) not between 1 and 160
   or target_currency is null or target_currency not in ('NGN','USD','GBP','AED')
   or target_cost is null or target_cost<=0 or evidence_note is null or char_length(btrim(evidence_note)) not between 10 and 2000 then
   raise exception using errcode='22023',message='Actual supplier SKU, quoted cost and evidence are required';
 end if;
 update public.commerce_supplier_products set is_selected=false where variant_id=target_variant and is_selected;
 insert into public.commerce_supplier_products(supplier_id,variant_id,supplier_sku,quoted_unit_cost,currency,is_selected)
   values(target_supplier,target_variant,btrim(target_supplier_sku),target_cost,target_currency,true)
   on conflict(supplier_id,variant_id) do update set supplier_sku=excluded.supplier_sku,
      quoted_unit_cost=excluded.quoted_unit_cost,currency=excluded.currency,is_selected=true returning id into mapped;
 insert into public.commerce_product_qa(product_id) values(target_product) on conflict(product_id) do nothing;
 update public.commerce_product_qa set sourcing_status='pending',exact_sku_verified=false,
   sample_status='not_ordered',quality_result='pending',functional_result='pending',
   packaging_result='pending',media_verification='pending',economics_approval=false,
   shipping_terms_approval=false,returns_warranty_approval=false,price_approval=false,
   final_decision='blocked' where product_id=target_product;
 update public.commerce_products set lifecycle_status='sourcing',merchandising_status='draft' where id=target_product;
 insert into public.commerce_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
   values(auth.uid(),'supplier.variant.selected','supplier_product',mapped::text,
     jsonb_build_object('product_id',target_product,'variant_id',target_variant,'supplier_id',target_supplier,'evidence_note',btrim(evidence_note),'qa_reset',true));
 return true;
end;
$$;
revoke all on function public.commerce_select_supplier(uuid,timestamptz,uuid,uuid,text,text,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.commerce_select_supplier(uuid,timestamptz,uuid,uuid,text,text,integer,text) to authenticated;

-- A bounded internal evidence reader returns only records belonging to this
-- product. Other customer/payment/admin audit events are not returned.
create or replace function public.commerce_product_review_history(target_product uuid)
returns table(action text,recorded_at timestamptz,evidence_note text)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.is_platform_operator(auth.uid()) then
   raise exception using errcode='42501',message='Platform operator authority required';
 end if;
 return query select a.action,a.created_at,a.metadata->>'evidence_note'
 from public.commerce_audit_events a
 where ((a.resource_type='product' and a.resource_id=target_product::text)
     or a.metadata->>'product_id'=target_product::text)
   and a.action in ('supplier.recorded','supplier.approved','supplier.variant.selected','product.qa.reviewed')
 order by a.created_at desc,a.id desc limit 50;
end;
$$;
revoke all on function public.commerce_product_review_history(uuid) from public,anon,authenticated,service_role;
grant execute on function public.commerce_product_review_history(uuid) to authenticated;
