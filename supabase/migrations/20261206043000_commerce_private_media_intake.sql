-- New private intake bucket. Existing public bucket and URLs are not changed
-- until an authorized migration inventory and delivery compatibility review.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('commerce-product-media-private','commerce-product-media-private',false,10485760,
 array['image/jpeg','image/png','image/webp','image/avif']::text[])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

-- Restrictive policy protects the private bucket even if a permissive storage
-- policy exists elsewhere. Trusted server storage operations use service role.
create policy commerce_private_media_no_client_access on storage.objects
as restrictive for all to anon,authenticated
using(bucket_id<>'commerce-product-media-private')
with check(bucket_id<>'commerce-product-media-private');

create or replace function public.commerce_record_private_media(target_product uuid,expected_version timestamptz,
 target_media uuid,target_path text,target_type text,target_alt text)
returns boolean language plpgsql security definer set search_path='' as $$
declare next_order integer;
begin
 perform private.commerce_lock_private_product(target_product,expected_version);
 if target_media is null or target_path is null or
   target_path not in ('private/'||target_product||'/'||target_media||'.jpg',
     'private/'||target_product||'/'||target_media||'.png',
     'private/'||target_product||'/'||target_media||'.webp',
     'private/'||target_product||'/'||target_media||'.avif')
   or target_type is null or target_type not in ('product','detail','demonstration','lifestyle')
   or target_alt is null or char_length(btrim(target_alt)) not between 1 and 250 then
   raise exception using errcode='22023',message='Invalid private media';
 end if;
 if not exists(select 1 from storage.objects where bucket_id='commerce-product-media-private' and name=target_path) then
   raise exception using errcode='22023',message='Private storage object not found';
 end if;
 select coalesce(max(sort_order),-1)+1 into next_order from public.commerce_product_media where product_id=target_product;
 insert into public.commerce_product_media(id,product_id,asset_url,storage_path,media_type,alt_text,sort_order,source,
 rights_status,publication_permission,verification_status,publication_status)
 values(target_media,target_product,'/api/catalog-media/'||target_media,target_path,
 target_type,btrim(target_alt),next_order,'OPERATOR_UPLOAD','pending',false,'unverified','unpublished');
 insert into public.commerce_product_qa(product_id) values(target_product) on conflict(product_id) do nothing;
 update public.commerce_product_qa set media_verification='pending',final_decision='blocked' where product_id=target_product;
 update public.commerce_products set merchandising_status='draft',lifecycle_status='qa' where id=target_product;
 insert into public.commerce_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
 values(auth.uid(),'product.media.uploaded','product_media',target_media::text,
 jsonb_build_object('product_id',target_product,'storage','private','media_type',target_type));
 return true;
end;
$$;
revoke all on function public.commerce_record_private_media(uuid,timestamptz,uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.commerce_record_private_media(uuid,timestamptz,uuid,text,text,text) to authenticated;

create function public.commerce_record_private_media_batch(target_product uuid, expected_version timestamptz,
  target_type text, target_alt text, assets jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  asset jsonb;
  current_version timestamptz := expected_version;
begin
  perform private.commerce_lock_private_product(target_product, expected_version);
  if jsonb_typeof(assets) is distinct from 'array' then
    raise exception using errcode='22023', message='Invalid private media batch';
  end if;
  if jsonb_array_length(assets) not between 1 and 12 then
    raise exception using errcode='22023', message='Select up to 12 images';
  end if;

  for asset in select value from jsonb_array_elements(assets) loop
    perform public.commerce_record_private_media(target_product, current_version,
      (asset->>'id')::uuid, asset->>'path', target_type, target_alt);
    select updated_at into current_version from public.commerce_products where id=target_product;
  end loop;
  return true;
end;
$$;
revoke all on function public.commerce_record_private_media_batch(uuid,timestamptz,text,text,jsonb)
  from public,anon,authenticated,service_role;
grant execute on function public.commerce_record_private_media_batch(uuid,timestamptz,text,text,jsonb) to authenticated;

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
   raise exception using errcode='40001',message='Product changed; reload before review';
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
revoke all on function public.commerce_review_private_media(uuid,timestamptz,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.commerce_review_private_media(uuid,timestamptz,uuid,text,text) to authenticated;

-- Prevent publishing a new staged image whose backing object has disappeared.
create or replace function private.commerce_require_private_media_objects()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.lifecycle_status='active' or new.merchandising_status='published' or new.publication_state='published' then
  if exists(select 1 from public.commerce_product_media m where m.product_id=new.id and m.storage_path like 'private/%'
     and not exists(select 1 from storage.objects o where o.bucket_id='commerce-product-media-private' and o.name=m.storage_path)) then
   raise exception using errcode='23514',message='Private media object missing';
  end if;
 end if;
 return new;
end;
$$;
revoke all on function private.commerce_require_private_media_objects() from public,anon,authenticated,service_role;
create trigger commerce_private_media_publish_gate before insert or update on public.commerce_products
for each row execute function private.commerce_require_private_media_objects();
