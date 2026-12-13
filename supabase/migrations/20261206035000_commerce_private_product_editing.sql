-- All authoring targets must remain private. Product version protects against
-- stale forms; commands serialize with publication using the same evidence
-- lock order (publication SHARE conflicts with ROW EXCLUSIVE).
create or replace function private.commerce_lock_private_product(target_product uuid, expected_version timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare p public.commerce_products%rowtype;
begin
  if auth.uid() is null or not private.is_platform_operator(auth.uid()) then
    raise exception using errcode='42501',message='Platform operator authority required';
  end if;
  lock table public.commerce_product_qa, public.commerce_product_content,
    public.commerce_variants, public.commerce_supplier_products,
    public.commerce_suppliers, public.commerce_product_media in row exclusive mode;
  select * into p from public.commerce_products where id=target_product for update;
  if not found or p.publication_state <> 'private' or p.merchandising_status not in ('draft','ready')
    or p.lifecycle_status in ('active','archived','rejected','paused') then
    raise exception using errcode='22023',message='Only private editable products are supported';
  end if;
  if expected_version is null or p.updated_at is distinct from expected_version then
    raise exception using errcode='40001',message='Product changed; reload before editing';
  end if;
end;
$$;
revoke all on function private.commerce_lock_private_product(uuid,timestamptz) from public,anon,authenticated,service_role;

create or replace function public.commerce_edit_product_draft(target_product uuid, expected_version timestamptz,
  target_name text, target_headline text, target_description text)
returns boolean language plpgsql security definer set search_path='' as $$
declare name_changed boolean;
begin
  perform private.commerce_lock_private_product(target_product,expected_version);
  if target_name is null or char_length(btrim(target_name)) not between 1 and 160
    or target_headline is null or char_length(btrim(target_headline)) not between 1 and 160
    or target_description is null or char_length(btrim(target_description)) not between 1 and 2000 then
    raise exception using errcode='22023',message='Invalid draft content';
  end if;
  select name is distinct from btrim(target_name) into name_changed from public.commerce_products where id=target_product;
  update public.commerce_products set name=btrim(target_name),description=btrim(target_description),
    lifecycle_status='research',merchandising_status='draft' where id=target_product;
  insert into public.commerce_product_content(product_id,headline,short_description)
    values(target_product,btrim(target_headline),btrim(target_description))
    on conflict(product_id) do update set headline=excluded.headline,short_description=excluded.short_description,updated_at=now();
  insert into public.commerce_product_qa(product_id) values(target_product) on conflict(product_id) do nothing;
  update public.commerce_product_qa set content_approval=false,exact_sku_verified=case when name_changed then false else exact_sku_verified end,final_decision='blocked' where product_id=target_product;
  insert into public.commerce_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
    values(auth.uid(),'product.draft.edited','product',target_product::text,jsonb_build_object('content_approval_reset',true));
  return true;
end;
$$;
revoke all on function public.commerce_edit_product_draft(uuid,timestamptz,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.commerce_edit_product_draft(uuid,timestamptz,text,text,text) to authenticated;

create or replace function public.commerce_save_private_variant(target_product uuid,expected_version timestamptz,
  target_variant uuid,target_sku text,target_currency text,target_price integer,target_active boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare saved uuid; old_variant public.commerce_variants%rowtype;
begin
  perform private.commerce_lock_private_product(target_product,expected_version);
  if target_sku is null or target_sku !~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$'
    or target_currency is null or target_currency not in ('NGN','USD','GBP','AED')
    or (target_price is not null and target_price<=0) or target_active is null
    or (target_active and target_price is null) then
    raise exception using errcode='22023',message='Invalid variant';
  end if;
  if target_variant is null then
    insert into public.commerce_variants(product_id,sku,currency,price_amount,status)
      values(target_product,target_sku,target_currency,target_price,case when target_active then 'active' else 'draft' end)
      returning id into saved;
  else
    select * into old_variant from public.commerce_variants where id=target_variant and product_id=target_product;
    if not found or old_variant.status='archived' then raise exception using errcode='22023',message='Variant not editable'; end if;
    -- Existing SKU identity and currency cannot be silently reassigned.
    if old_variant.sku <> target_sku or old_variant.currency <> target_currency then
      raise exception using errcode='22023',message='Existing SKU and currency are immutable; create a new variant';
    end if;
    update public.commerce_variants set price_amount=target_price,
      compare_at_amount=case when compare_at_amount>=target_price then compare_at_amount else null end,
      status=case when target_active then 'active' else 'draft' end
      where id=target_variant returning id into saved;
  end if;
  insert into public.commerce_product_qa(product_id) values(target_product) on conflict(product_id) do nothing;
  update public.commerce_product_qa set exact_sku_verified=false,price_approval=false,
    economics_approval=false,final_decision='blocked' where product_id=target_product;
  update public.commerce_products set lifecycle_status='research',merchandising_status='draft' where id=target_product;
  insert into public.commerce_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
    values(auth.uid(),'product.variant.saved','product_variant',saved::text,jsonb_build_object('product_id',target_product,'active',target_active,'approvals_reset',true));
  return saved;
end;
$$;
revoke all on function public.commerce_save_private_variant(uuid,timestamptz,uuid,text,text,integer,boolean) from public,anon,authenticated,service_role;
grant execute on function public.commerce_save_private_variant(uuid,timestamptz,uuid,text,text,integer,boolean) to authenticated;

-- Every attestation requires a human admin and a reason/evidence reference.
-- No client-supplied role or arbitrary dynamic SQL. Final review also invokes
-- the authoritative gate; the transaction rolls back if evidence is incomplete.
create or replace function public.commerce_review_private_product(target_product uuid,expected_version timestamptz,
  target_gate text,target_pass boolean,evidence_note text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not private.is_platform_admin(auth.uid()) then
    raise exception using errcode='42501',message='Platform administrator authority required';
  end if;
  perform private.commerce_lock_private_product(target_product,expected_version);
  if target_pass is null or evidence_note is null or char_length(btrim(evidence_note)) not between 10 and 2000 then
    raise exception using errcode='22023',message='A review decision and evidence note are required';
  end if;
  insert into public.commerce_product_qa(product_id) values(target_product) on conflict(product_id) do nothing;
  case target_gate
    when 'sourcing_status' then update public.commerce_product_qa set sourcing_status=case when target_pass then 'verified' else 'blocked' end where product_id=target_product;
    when 'exact_sku_verified' then update public.commerce_product_qa set exact_sku_verified=target_pass where product_id=target_product;
    when 'sample_status' then update public.commerce_product_qa set sample_status=case when target_pass then 'approved' else 'rejected' end where product_id=target_product;
    when 'quality_result' then update public.commerce_product_qa set quality_result=case when target_pass then 'pass' else 'fail' end where product_id=target_product;
    when 'functional_result' then update public.commerce_product_qa set functional_result=case when target_pass then 'pass' else 'fail' end where product_id=target_product;
    when 'packaging_result' then update public.commerce_product_qa set packaging_result=case when target_pass then 'pass' else 'fail' end where product_id=target_product;
    when 'media_verification' then update public.commerce_product_qa set media_verification=case when target_pass then 'approved' else 'blocked' end where product_id=target_product;
    when 'economics_approval' then update public.commerce_product_qa set economics_approval=target_pass where product_id=target_product;
    when 'shipping_terms_approval' then update public.commerce_product_qa set shipping_terms_approval=target_pass where product_id=target_product;
    when 'returns_warranty_approval' then update public.commerce_product_qa set returns_warranty_approval=target_pass where product_id=target_product;
    when 'price_approval' then update public.commerce_product_qa set price_approval=target_pass where product_id=target_product;
    when 'content_approval' then update public.commerce_product_qa set content_approval=target_pass where product_id=target_product;
    when 'final_decision' then update public.commerce_product_qa set final_decision=case when target_pass then 'ready' else 'blocked' end where product_id=target_product;
    else raise exception using errcode='22023',message='Unknown review gate';
  end case;
  if target_gate <> 'final_decision' then
    update public.commerce_product_qa set final_decision='blocked' where product_id=target_product;
  elsif target_pass and not private.commerce_product_launch_ready(target_product) then
    raise exception using errcode='23514',message='Product launch gates are incomplete';
  end if;
  update public.commerce_products set lifecycle_status=case when target_gate='final_decision' and target_pass then 'ready' else 'qa' end,
    merchandising_status=case when target_gate='final_decision' and target_pass then 'ready' else 'draft' end where id=target_product;
  insert into public.commerce_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
    values(auth.uid(),'product.qa.reviewed','product',target_product::text,
      jsonb_build_object('gate',target_gate,'passed',target_pass,'evidence_note',btrim(evidence_note)));
  return true;
end;
$$;
revoke all on function public.commerce_review_private_product(uuid,timestamptz,text,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.commerce_review_private_product(uuid,timestamptz,text,boolean,text) to authenticated;
-- Authorized Admin readers, not mutation authority.
grant select on public.commerce_product_qa,public.commerce_product_content,public.commerce_product_media,
  public.commerce_supplier_products,public.commerce_suppliers to service_role;

-- The Admin UI must approve the precise version it displayed, even when
-- another reviewer made changes and re-approved while the form was open.
create or replace function public.commerce_publish_reviewed_product(target_product uuid,expected_version timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
declare current_product public.commerce_products%rowtype;
begin
  if auth.uid() is null or not private.is_platform_admin(auth.uid()) then
    raise exception using errcode='42501',message='Platform administrator authority required';
  end if;
  lock table public.commerce_product_qa, public.commerce_product_content,
    public.commerce_variants, public.commerce_supplier_products,
    public.commerce_suppliers, public.commerce_product_media in share mode;
  select * into current_product from public.commerce_products where id=target_product for update;
  if found and current_product.lifecycle_status='active' and current_product.merchandising_status='published'
    and current_product.publication_state='published' then
    return public.commerce_publish_product(target_product);
  end if;
  if not found or expected_version is null or current_product.updated_at is distinct from expected_version then
    raise exception using errcode='40001',message='Product changed; reload before publication';
  end if;
  return public.commerce_publish_product(target_product);
end;
$$;
revoke all on function public.commerce_publish_reviewed_product(uuid,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.commerce_publish_reviewed_product(uuid,timestamptz) to authenticated;
