// Read only the existing publication-gated security-invoker view.
export async function readCatalog(url, env = process.env, fetcher = fetch) {
  const params = url.searchParams;
  const raw = params.get("limit") ?? "20";
  const offset = params.get("offset") ?? "0";
  if ([...params.keys()].some(k => !["limit","offset"].includes(k)) ||
      params.getAll("limit").length > 1 || params.getAll("offset").length > 1 ||
      !/^[1-9][0-9]?$|^100$/.test(raw) || !/^(0|[1-9][0-9]{0,3})$/.test(offset))
    return { status:400, body:{error:"invalid_pagination"} };
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  try {
    const base = new URL(env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL);
    if (base.protocol !== "https:" || base.username || base.password || !key?.startsWith("sb_publishable_")) throw new Error("configuration");
    const target = new URL("/rest/v1/commerce_catalog",base);
    const fields = ["id","slug","name","collection","variant_id","sku","price_amount","currency"];
    target.search = new URLSearchParams({select:fields.join(","),order:"slug.asc,id.asc,variant_id.asc,media_id.asc",limit:raw,offset}).toString();
    const response = await fetcher(target,{headers:{apikey:key,accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(5000)});
    if (!response.ok) throw new Error("upstream");
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length > Number(raw)) throw new Error("shape");
    const items = rows.map(row => {
      if (!row || !fields.filter(f=>f!=="price_amount").every(f=>typeof row[f]==="string") ||
          !Number.isSafeInteger(row.price_amount) || row.price_amount <= 0 || !/^[A-Za-z]{3}$/.test(row.currency)) throw new Error("shape");
      return Object.fromEntries(fields.map(f=>[f,row[f]]));
    });
    return {status:200,body:{items,limit:Number(raw),offset:Number(offset)}};
  } catch { return {status:503,body:{error:"catalog_unavailable"}}; }
}
