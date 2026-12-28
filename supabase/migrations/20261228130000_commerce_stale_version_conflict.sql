-- QS-ONE-018. A stale form is a permanent version conflict. SQLSTATE 40001
-- makes the API retry the same stale version. Return HTTP 409 instead.
-- Keep signatures, ownership, grants, locks and all other checks unchanged.
-- Require previously installed functions so a partial history fails closed.
do $guard$
begin
  if to_regprocedure('private.commerce_lock_private_product(uuid,timestamptz)') is null
    or to_regprocedure('public.commerce_publish_reviewed_product(uuid,timestamptz)') is null
    or to_regprocedure('public.commerce_review_private_media(uuid,timestamptz,uuid,text,text)') is null then
    raise exception 'Commerce command prerequisites missing';
  end if;
end
$guard$;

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
    raise exception using errcode='PT409',message='Product changed; reload before editing';
  end if;
end;
$$;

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
    raise exception using errcode='PT409',message='Product changed; reload before publication';
  end if;
  return public.commerce_publish_product(target_product);
end;
$$;

create or replace function public.commerce_review_private_media(target_product uuid,expected_version timestamptz,
 target_media uuid,target_decision text,evidence_note text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
 m public.commerce_product_media%rowtype;
 p public.commerce_products%rowtype;
 is_published boolean;

begin
 if auth.uid() is null or not private.is_platform_admin(auth.uid()) then
  raise exception using errcode='42501',message='Platform administrator authority required';
 end if;
 if target_decision is null or target_decision not in ('approve','reject','restrict','unpublish')
   or evidence_note is null or char_length(btrim(evidence_note)) not between 10 and 2000 then
  raise exception using errcode='22023',message='Review decision and evidence required';
 end if;
 lock table public.commerce_product_qa, public.commerce_product_content, public.commerce_variants,
   public.commerce_supplier_products, public.commerce_suppliers, public.commerce_product_media in row exclusive mode;
 select * into p from public.commerce_products where id=target_product for update;
 is_published := found and p.lifecycle_status='active' and p.merchandising_status='published' and p.publication_state='published';
 if is_published then
  if expected_version is distinct from p.updated_at then
   raise exception using errcode='PT409',message='Product changed; reload before review';
  end if;
  if target_decision='approve' then
   raise exception using errcode='22023',message='Publication review required before restoring media';
  end if;
 else
  perform private.commerce_lock_private_product(target_product,expected_version);
 end if;
 select * into m from public.commerce_product_media where id=target_media and product_id=target_product;
 if not found then raise exception using errcode='22023',message='Media not found for product'; end if;
 if target_decision='approve' then
  -- New private assets must still exist in storage at time of approval.
  if m.storage_path like 'private/%' and not exists(select 1 from storage.objects where bucket_id='commerce-product-media-private' and name=m.storage_path) then
   raise exception using errcode='23514',message='Private media object missing';
  end if;
  update public.commerce_product_media set rights_status='approved',verification_status='verified',publication_status='published',publication_permission=true where id=m.id;
 else
  update public.commerce_product_media set rights_status=case when target_decision='reject' then 'rejected' when target_decision='restrict' then 'restricted' else rights_status end,
   verification_status='unverified',publication_status=case when target_decision='restrict' then 'restricted' else 'unpublished' end,publication_permission=false where id=m.id;
 end if;
 if not is_published then
  insert into public.commerce_product_qa(product_id) values(target_product) on conflict(product_id) do nothing;
  update public.commerce_product_qa set media_verification='pending',final_decision='blocked' where product_id=target_product;
  update public.commerce_products set merchandising_status='draft',lifecycle_status='qa' where id=target_product;
 end if;
 insert into public.commerce_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
 values(auth.uid(),'product.media.reviewed','product_media',m.id::text,jsonb_build_object('product_id',target_product,'decision',target_decision,'evidence_note',btrim(evidence_note)));
 return true;
end;
$$;
