"""Replay ordered source references and reviewed structured Dev operations locally."""
import json
import os
import re
import tempfile
from pathlib import Path
from rehearse import DB, ANCHOR, HERE, ROOT, execute, require, sql

DOLLAR = re.compile(r"\$(?:[A-Za-z_][A-Za-z_0-9]*)?\$")
WORD = re.compile(r"[A-Za-z0-9_][A-Za-z0-9_$]*")
SAFE = re.compile(r"(?:[a-z_][a-z0-9_]*|[().,])\Z")
ROLES = {"public", "anon", "authenticated", "service_role"}
PRIVS = {"all", "select", "insert", "update", "delete", "truncate", "references",
         "trigger", "maintain", "execute", "usage"}

def split_sql(text):
    """Split top-level SQL only; preserve literals and nested comments."""
    i = start = 0
    seen = False
    last = ""
    statements = []
    n = len(text)
    while i < n:
        c = text[i]
        if c.isspace():
            i += 1
            continue
        if text.startswith("--", i):
            j = text.find("\n", i + 2)
            i = n if j < 0 else j + 1
            continue
        if text.startswith("/*", i):
            i += 2
            level = 1
            while i < n and level:
                if text.startswith("/*", i):
                    level += 1
                    i += 2
                elif text.startswith("*/", i):
                    level -= 1
                    i += 2
                else:
                    i += 1
            require(level == 0, "Unclosed block comment")
            continue
        if c in ("'", '"'):
            escaped = c == "'" and last == "e" and i > 0 and text[i-1].lower() == "e"
            i += 1
            closed = False
            while i < n:
                if escaped and text[i] == "\\":
                    i += 2
                elif text[i] == c:
                    if i + 1 < n and text[i+1] == c:
                        i += 2
                    else:
                        i += 1
                        closed = True
                        break
                else:
                    i += 1
            require(closed, "Unclosed quoted literal")
            seen, last = True, ""
            continue
        tag = DOLLAR.match(text, i) if c == "$" else None
        if tag:
            end = text.find(tag.group(), tag.end())
            require(end >= 0, "Unclosed dollar body")
            i = end + len(tag.group())
            seen, last = True, ""
            continue
        if c == ";":
            if seen:
                statements.append(text[start:i+1])
            i += 1
            start, seen, last = i, False, ""
            continue
        word = WORD.match(text, i)
        if word:
            last = word.group().lower()
            i = word.end()
        else:
            last = c
            i += 1
        seen = True
    if seen:
        statements.append(text[start:].rstrip() + "\n;")
    return statements

def render_operation(op):
    name = op["op"]
    if name in ("grant", "revoke"):
        priv, obj, roles = (op[k] for k in ("privileges", "objects", "roles"))
        require(all(SAFE.fullmatch(t) for t in priv+obj+roles), "Unsafe structured token")
        require(set(roles)-{","} <= ROLES, "Unexpected role")
        require(priv[0] in PRIVS and (obj[0] in {"public", "private", "function"}),
                "Unexpected privilege or object category")
        return f"{name} {' '.join(priv)} on {' '.join(obj)} {'to' if name=='grant' else 'from'} {' '.join(roles)};"
    controls = {
        "begin": "begin;",
        "commit": "commit;",
        "lock_timeout": "set local lock_timeout = '5s';",
        "reload_schema": "notify pgrst, 'reload schema';",
        "empty_schema_guard": """do $guard$ begin
          if exists (select 1 from pg_tables where schemaname in ('public','private'))
          then raise exception 'Expected empty disposable schema'; end if;
        end; $guard$;""",
        "commerce_update_triggers": """
          do $guard$ declare rel text; begin
          foreach rel in array array['commerce_customers','commerce_addresses','commerce_products',
          'commerce_variants','commerce_inventory','commerce_product_media','commerce_suppliers',
          'commerce_supplier_products','commerce_product_qa','commerce_carts','commerce_cart_items',
          'commerce_discounts','commerce_bundles','commerce_orders','commerce_payments',
          'commerce_fulfillments','commerce_returns','commerce_refunds']
          loop execute format('create trigger %I before update on public.%I for each row execute function private.commerce_touch_updated_at()', rel||'_updated_at', rel); end loop;
          end; $guard$;
        """,
        "intake_preflight": """do $guard$ begin
          if (select count(*) from public.assessment_requests) <> 0
          or (select count(*) from information_schema.columns where table_schema='public' and table_name='assessment_requests') <> 8
          or to_regclass('private.discovery_pilot_invites') is not null
          or to_regclass('private.assessment_intake_quota') is not null
          or to_regprocedure('public.submit_public_form(text,jsonb)') is not null
          or to_regprocedure('public.decide_assessment_review(uuid,text,text,jsonb)') is not null
          or to_regprocedure('public.is_platform_operator(uuid)') is not null
          or has_any_column_privilege('authenticated','public.assessment_requests','select')
          or has_any_column_privilege('anon','public.assessment_requests','select')
          or not has_function_privilege('authenticated','private.is_platform_operator(uuid)','execute')
          then raise exception 'Disposable intake preflight drift'; end if;
        end; $guard$;"""
    }
    require(name in controls, "Unknown structured operation")
    return controls[name]

def emit(label, query):
    print(label+"_BEGIN", flush=True)
    print(sql(query), flush=True)
    print(label+"_END", flush=True)

def reconstruct():
    require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("DATABASE_URL") == DB,
            "Only run in disposable Actions database")
    require(execute(["git","rev-parse","HEAD"]) == os.environ.get("SOURCE_SHA"),
            "Unexpected exact source")
    execute(["git","diff","--exit-code",ANCHOR,"HEAD","--","supabase/migrations","supabase/tests"])
    recipe = json.loads((HERE/"dev-ledger-recipe.json").read_text())
    require(recipe["anchor"] == ANCHOR and len(recipe["files"]) == 100
            and len(recipe["records"]) == 31, "Unexpected inventory")
    require(sorted(recipe["files"]) == sorted(p.name for p in (ROOT/"supabase/migrations").glob("*.sql")),
            "Source inventory changed")
    source = [split_sql((ROOT/"supabase/migrations"/f).read_text()) for f in recipe["files"]]
    require([len(x) for x in source] == recipe["counts"], "Source statement boundaries changed")
    require(sum(len(r["operations"]) for r in recipe["records"]) == 699, "Ledger operation count changed")
    require(sql("select count(*) from pg_tables where schemaname in ('public','private');") == "0",
            "Expected empty disposable database")
    for path in sorted((ROOT/"supabase/tests/bootstrap").glob("*.sql")):
        execute(["psql",DB,"-Xq","-v","ON_ERROR_STOP=1","--single-transaction","-f",str(path)])
    versions = [r["version"] for r in recipe["records"]]
    require(versions == sorted(set(versions)), "Ledger order changed")
    with tempfile.TemporaryDirectory(prefix="qs-dev-ledger-") as tmp:
        for record in recipe["records"]:
            version = record["version"]
            require(re.fullmatch(r"\d{14}",version), "Invalid version")
            ops = record["operations"]
            statements = [source[o[0]][o[1]] if isinstance(o,list) else render_operation(o) for o in ops]
            explicit = any(isinstance(o,dict) and o["op"]=="begin" for o in ops)
            args = ["psql",DB,"-Xq","-v","ON_ERROR_STOP=1"]
            if not explicit:
                args.append("--single-transaction")
            path = Path(tmp)/(version+".sql")
            path.write_text("\n".join(statements)+"\n")
            print("Ledger model",version,flush=True)
            execute(args+["-f",str(path)])

def main():
    reconstruct()
    emit("LEDGER_APP", (ROOT/"scripts/db/qs-app-readiness.sql").read_text())
    emit("LEDGER_COMMERCE", (ROOT/"scripts/db/commerce-readiness.sql").read_text())
    emit("LEDGER_PRIVILEGES", (HERE/"privilege-surface.sql").read_text())
    emit("LEDGER_CATALOG", (HERE/"baseline-fingerprints.sql").read_text())
    print("31 record source-reference model completed; external comparison required",flush=True)

if __name__ == "__main__":
    main()
