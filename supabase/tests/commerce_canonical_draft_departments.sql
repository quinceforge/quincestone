begin;
insert into auth.users(id) values ('d1000000-0000-4000-8000-000000000001');
insert into public.platform_admins(user_id,role,active) values ('d1000000-0000-4000-8000-000000000001','operator',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',true);
do $$ declare d text; begin
 foreach d in array array['drive','home','pet','travel','work','companion','home-outdoor'] loop
  perform public.commerce_create_product_draft('qs-canonical-'||d,'Synthetic',''||d,'Synthetic description','Synthetic headline',null,null,null);
 end loop;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.commerce_products where slug like 'qs-canonical-%' and publication_state='private' and collection in ('drive','home','pet','travel','work')) <> 7 then raise exception 'canonical draft creation failed'; end if;
 if not exists(select 1 from public.commerce_products where slug='qs-canonical-companion' and collection='pet') or not exists(select 1 from public.commerce_products where slug='qs-canonical-home-outdoor' and collection='home') then raise exception 'legacy aliases not normalized'; end if;
 if not exists(select 1 from public.commerce_audit_events where action='product.draft.created' and metadata->>'collection'='work' and actor_user_id='d1000000-0000-4000-8000-000000000001') then raise exception 'canonical audit missing'; end if;
end $$;
set local role anon;
do $$ begin if exists(select 1 from public.commerce_catalog where slug like 'qs-canonical-%') then raise exception 'drafts exposed'; end if; end $$;
reset role;
rollback;
