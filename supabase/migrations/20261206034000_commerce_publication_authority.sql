-- Restore the supplier predicate lost by the media/content gate replacement.
-- All active variants must be priced and have an approved selected supplier.
create or replace function private.commerce_product_launch_ready(target_product uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.commerce_products p
    join public.commerce_product_qa q on q.product_id = p.id
    where p.id = target_product
      and q.sourcing_status = 'verified' and q.exact_sku_verified
      and q.sample_status = 'approved' and q.quality_result = 'pass'
      and q.functional_result = 'pass' and q.packaging_result = 'pass'
      and q.media_verification = 'approved' and q.economics_approval
      and q.shipping_terms_approval and q.returns_warranty_approval
      and q.price_approval and q.content_approval and q.final_decision = 'ready'
      and exists (select 1 from public.commerce_product_content c
        where c.product_id = p.id and nullif(btrim(c.headline),'') is not null
          and nullif(btrim(c.short_description),'') is not null)
      and exists (select 1 from public.commerce_variants v where v.product_id = p.id and v.status = 'active')
      and not exists (
        select 1 from public.commerce_variants v where v.product_id = p.id and v.status = 'active'
        and (v.price_amount is null or v.price_amount <= 0 or not exists (
          select 1 from public.commerce_supplier_products sp
          join public.commerce_suppliers s on s.id = sp.supplier_id
          where sp.variant_id = v.id and sp.is_selected and s.status = 'approved'
        ))
      )
      and exists (select 1 from public.commerce_product_media m where m.product_id = p.id)
      and not exists (select 1 from public.commerce_product_media m
        where m.product_id = p.id and (
          m.rights_status <> 'approved' or not m.publication_permission
          or m.verification_status <> 'verified' or m.publication_status <> 'published'
          or (m.variant_id is not null and not exists (
            select 1 from public.commerce_variants v where v.id = m.variant_id and v.product_id = p.id
          ))
        ))
  );
$$;
revoke all on function private.commerce_product_launch_ready(uuid) from public, anon, authenticated, service_role;

-- Expose only an authorized boolean, not internal supplier or QA evidence.
create or replace function public.commerce_product_ready_for_publication(target_product uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_platform_operator(auth.uid()) then
    raise exception using errcode = '42501', message = 'Platform operator authority required';
  end if;
  return private.commerce_product_launch_ready(target_product);
end;
$$;
revoke all on function public.commerce_product_ready_for_publication(uuid) from public, anon, authenticated, service_role;
grant execute on function public.commerce_product_ready_for_publication(uuid) to authenticated;

-- This existing RPC is the only browser-callable publication command.
-- Lock the product and evidence tables against concurrent writes for the duration
-- of the transaction. This conservative lock is acceptable for low-volume manual
-- launches; use a shared per-product writer protocol before scaling.
create or replace function public.commerce_publish_product(target_product uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  current_product public.commerce_products%rowtype;
begin
  if actor is null or not private.is_platform_admin(actor) then
    raise exception using errcode = '42501', message = 'Platform administrator authority required';
  end if;
  lock table public.commerce_product_qa, public.commerce_product_content,
    public.commerce_variants, public.commerce_supplier_products,
    public.commerce_suppliers, public.commerce_product_media in share mode;
  select * into current_product from public.commerce_products where id = target_product for update;
  if not found then raise exception using errcode = '22023', message = 'Product not found'; end if;
  if current_product.lifecycle_status in ('archived','rejected','paused') then
    raise exception using errcode = '22023', message = 'Product lifecycle does not permit publication';
  end if;
  if not private.commerce_product_launch_ready(target_product) then
    raise exception using errcode = '23514', message = 'Product launch gates are incomplete';
  end if;
  if current_product.lifecycle_status = 'active' and current_product.merchandising_status = 'published'
    and current_product.publication_state = 'published' then return true; end if;
  update public.commerce_products set lifecycle_status = 'active',
    merchandising_status = 'published', publication_state = 'published' where id = target_product;
  insert into public.commerce_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
    values(actor,'product.published','product',target_product::text,jsonb_build_object('launch_gate','passed'));
  return true;
end;
$$;
revoke all on function public.commerce_publish_product(uuid) from public, anon, authenticated, service_role;
grant execute on function public.commerce_publish_product(uuid) to authenticated;

-- Preserve read policies but forbid direct API mutations. Commands must provide
-- caller authority and audit; service integration grants remain separate.
revoke insert, update, delete, truncate on public.commerce_products, public.commerce_variants,
  public.commerce_product_qa, public.commerce_product_content, public.commerce_product_media,
  public.commerce_supplier_products, public.commerce_suppliers, public.commerce_audit_events
  from public, anon, authenticated;
