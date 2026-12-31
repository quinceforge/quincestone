-- Preserve the workspace App's explicit authenticated grants and membership RLS.
-- Clean replay exposed default anonymous grants not present in hosted Dev.
-- Remove table and column grants to anon/PUBLIC; no rows or policies are changed.
revoke all privileges on table
  public.customers, public.interactions, public.human_reviews,
  public.intelligence_traces, public.knowledge_documents,
  public.policies, public.operational_alerts
from anon, public;

do $workspace_anon_boundary$
declare
  relation_name text;
  column_names text;
begin
  foreach relation_name in array array[
    'customers','interactions','human_reviews','intelligence_traces',
    'knowledge_documents','policies','operational_alerts'
  ] loop
    select string_agg(quote_ident(a.attname), ', ' order by a.attnum)
      into strict column_names
      from pg_attribute a
      where a.attrelid = format('public.%I', relation_name)::regclass
        and a.attnum > 0 and not a.attisdropped;
    execute format(
      'revoke select (%s), insert (%s), update (%s), references (%s) on table public.%I from anon, public',
      column_names, column_names, column_names, column_names, relation_name
    );
  end loop;
end $workspace_anon_boundary$;
