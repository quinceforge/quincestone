begin;
do $$ begin
 if exists (select 1 from public.commerce_products where collection in ('companion','home-outdoor')) then raise exception 'legacy stored values remain'; end if;
 if not exists(select 1 from public.commerce_products where slug='pet-grooming-vacuum-system' and collection='pet' and publication_state='private') then raise exception 'existing pet mapping lost'; end if;
 if not exists(select 1 from public.commerce_products where slug='smart-bird-feeder-camera' and collection='home' and publication_state='private') then raise exception 'existing home mapping lost'; end if;
end $$;
insert into public.commerce_products(slug,name,collection) values ('qs-taxonomy-work','Synthetic work','work'),('qs-taxonomy-legacy-pet','Synthetic pet','companion'),('qs-taxonomy-legacy-home','Synthetic home','home-outdoor');
do $$ begin
 if not exists(select 1 from public.commerce_products where slug='qs-taxonomy-legacy-pet' and collection='pet') then raise exception 'legacy pet not normalized'; end if;
 if not exists(select 1 from public.commerce_products where slug='qs-taxonomy-legacy-home' and collection='home') then raise exception 'legacy home not normalized'; end if;
 begin insert into public.commerce_products(slug,name,collection) values ('qs-taxonomy-bad','Synthetic invalid','unknown'); raise exception 'invalid department accepted'; exception when check_violation then null; end;
end $$;
set local role anon;
do $$ begin
 if exists(select 1 from public.commerce_catalog where slug like 'qs-taxonomy-%') then raise exception 'private draft visible'; end if;
end $$;
reset role;
rollback;
