-- Canonical taxonomy. Keep identifiers, relationships, SKUs, and product state.
-- Legacy clients may still submit the old aliases, normalized before constraint
-- enforcement. Existing Shop readers must support both values during rollout.
alter table public.commerce_products drop constraint commerce_products_collection_check;
create or replace function private.commerce_normalize_department()
returns trigger language plpgsql set search_path='' as $$
begin
  new.collection := case new.collection when 'companion' then 'pet' when 'home-outdoor' then 'home' else new.collection end;
  return new;
end;
$$;
revoke all on function private.commerce_normalize_department() from public,anon,authenticated,service_role;
create trigger commerce_department_normalization before insert or update of collection on public.commerce_products
for each row execute function private.commerce_normalize_department();
-- Existing publication triggers remain active; migration fails rather than
-- silently bypassing an invalid published product. Resolve such rows first.
update public.commerce_products set collection=case collection when 'companion' then 'pet' when 'home-outdoor' then 'home' end
where collection in ('companion','home-outdoor');
alter table public.commerce_products add constraint commerce_products_collection_check
check (collection in ('drive','home','pet','travel','work'));
