-- A private authoring command; not a publication or supplier-approval command.
-- Existing canonical collection values are retained until the departments
-- migration is reconciled across Shop and Admin.
create or replace function public.commerce_create_product_draft(
  target_slug text, target_name text, target_collection text,
  target_description text, target_headline text,
  target_sku text, target_currency text, target_price_amount integer
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  product_id uuid;
begin
  if actor is null or not private.is_platform_operator(actor) then
    raise exception using errcode = '42501', message = 'Platform operator authority required';
  end if;
  if target_slug is null or char_length(target_slug) > 100
     or target_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or target_name is null or char_length(btrim(target_name)) not between 1 and 160
     or target_collection is null or target_collection not in ('drive','home-outdoor','companion','travel')
     or target_description is null or char_length(btrim(target_description)) not between 1 and 2000
     or target_headline is null or char_length(btrim(target_headline)) not between 1 and 160 then
    raise exception using errcode = '22023', message = 'Invalid product draft fields';
  end if;
  if target_sku is null then
    if target_currency is not null or target_price_amount is not null then
      raise exception using errcode = '22023', message = 'SKU required for variant fields';
    end if;
  elsif target_sku !~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$'
    or target_currency is null or target_currency not in ('NGN','USD','GBP','AED')
    or (target_price_amount is not null and target_price_amount <= 0) then
    raise exception using errcode = '22023', message = 'Invalid draft variant';
  end if;

  -- Duplicate slug or SKU rejects the entire transaction; no partial product,
  -- QA/content or audit row survives. A retry cannot create duplicate identity.
  insert into public.commerce_products (slug,name,collection,description,lifecycle_status,merchandising_status,publication_state)
  values (target_slug,btrim(target_name),target_collection,btrim(target_description),'research','draft','private')
  returning id into product_id;
  insert into public.commerce_product_qa (product_id) values (product_id);
  insert into public.commerce_product_content (product_id,headline,short_description)
  values (product_id,btrim(target_headline),btrim(target_description));
  if target_sku is not null then
    insert into public.commerce_variants (product_id,sku,status,currency,price_amount)
    values (product_id,target_sku,'draft',target_currency,target_price_amount);
  end if;
  insert into public.commerce_audit_events (actor_user_id, action, resource_type, resource_id, metadata)
  values (actor,'product.draft.created','product',product_id::text,
    jsonb_build_object('collection',target_collection,'has_variant',target_sku is not null));
  return product_id;
end;
$$;
revoke all on function public.commerce_create_product_draft(text,text,text,text,text,text,text,integer)
  from public, anon, authenticated, service_role;
grant execute on function public.commerce_create_product_draft(text,text,text,text,text,text,text,integer)
  to authenticated;

-- Existing authorized Admin detail/list readers need these read-only grants
-- in addition to 20260911214202 and the catalog/media grants proposed in #153.
grant select on public.commerce_product_qa, public.commerce_product_content,
  public.commerce_product_media, public.commerce_supplier_products to service_role;

comment on function public.commerce_create_product_draft(text,text,text,text,text,text,text,integer)
  is 'Caller-authorized private product, QA and content creation, optional draft variant and atomic audit. Duplicate identities fail closed; never publishes.';
