-- Repair the over-escaped customer email predicate. Keep null email and the
-- existing 254-character limit; reject whitespace and multiple @ signs.
-- No changes to rows, grants, RLS, or customer write authority.
alter table public.customers
  drop constraint customers_email_check,
  add constraint customers_email_check check (
    email is null or (
      char_length(email) <= 254
      and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
    )
  );
