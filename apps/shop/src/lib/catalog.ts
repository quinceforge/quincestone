// Only the published, RLS-constrained commerce_catalog view is a browser read authority.
import type { SupabaseClient } from "@supabase/supabase-js";
import { departmentLabel } from "./departments";

export type Json = Record<string, unknown>;
export type CatalogRow = {
  id: string; slug: string; name: string; description: string | null; collection: string;
  content_eyebrow: string | null; content_headline: string | null; content_subheadline: string | null;
  content_short_description: string | null; content_story: string | null;
  benefit_blocks: Json[] | null; feature_blocks: Json[] | null; specs: Json[] | null; included_items: Json[] | null;
  usage_steps: Json[] | null; faq: Json[] | null; content_shipping: Json | null; content_returns_policy: Json | null;
  content_seo_title: string | null; content_seo_description: string | null;
  variant_id: string; sku: string; option_values: Record<string, string>; price_amount: number | null; currency: string;
  compare_at_amount: number | null; weight_grams: number | null; dimensions: Json | null;
  media_id: string | null; asset_url: string | null; media_type: string | null; alt_text: string | null; sort_order: number | null;
};
export type Product = Pick<CatalogRow, "id" | "slug" | "name" | "description" | "collection" | "content_eyebrow" | "content_headline" | "content_subheadline" | "content_short_description" | "content_story" | "benefit_blocks" | "feature_blocks" | "specs" | "included_items" | "usage_steps" | "faq" | "content_shipping" | "content_returns_policy" | "content_seo_title" | "content_seo_description"> & {variants: CatalogRow[]; media: CatalogRow[]};

export async function loadCatalogRows(client: SupabaseClient): Promise<CatalogRow[]> {
  const rows: CatalogRow[] = [];
  // Stable tie-breakers prevent truncating a variant/media join at the API's row limit.
  // Fail closed rather than treating an incomplete catalogue as authoritative.
  const size = 250;
  for (let page = 0; page < 40; page++) {
    const {data, error} = await client.from("commerce_catalog").select("*")
      .order("slug").order("variant_id").order("sort_order", {nullsFirst:false}).order("media_id")
      .range(page * size, (page + 1) * size - 1);
    if (error || !Array.isArray(data)) throw new Error("Catalog unavailable.");
    rows.push(...data as CatalogRow[]);
    if (data.length < size) return rows;
  }
  throw new Error("Catalog exceeds the complete-read limit.");
}

export function groupCatalog(rows: CatalogRow[]): Product[] {
  const map = new Map<string, Product>();
  for (const row of rows) {
    if (!row.id || !row.slug || !row.name || !row.variant_id) continue;
    let product=map.get(row.id);
    if (!product) {
      const {id,slug,name,description,collection,content_eyebrow,content_headline,content_subheadline,content_short_description,content_story,benefit_blocks,feature_blocks,specs,included_items,usage_steps,faq,content_shipping,content_returns_policy,content_seo_title,content_seo_description}=row;
      product={id,slug,name,description,collection,content_eyebrow,content_headline,content_subheadline,content_short_description,content_story,benefit_blocks,feature_blocks,specs,included_items,usage_steps,faq,content_shipping,content_returns_policy,content_seo_title,content_seo_description,variants:[],media:[]};
      map.set(id,product);
    }
    if (!product.variants.some(v=>v.variant_id===row.variant_id)) product.variants.push(row);
    if (row.media_id && row.asset_url && !product.media.some(m=>m.media_id===row.media_id)) product.media.push(row);
  }
  for(const product of map.values()) product.media.sort((a,b)=>(a.sort_order ?? Number.MAX_SAFE_INTEGER)-(b.sort_order ?? Number.MAX_SAFE_INTEGER) || (a.media_id || "").localeCompare(b.media_id || ""));
  return [...map.values()];
}

export function currencyCode(currency: string) { return typeof currency==="string" ? currency.toUpperCase() : ""; }
export function isPriced(row: CatalogRow | undefined): row is CatalogRow & {price_amount:number} {
  return Boolean(row && Number.isSafeInteger(row.price_amount) && row.price_amount!>0 && /^[A-Z]{3}$/.test(currencyCode(row.currency)) && (!["ISK","UGX"].includes(currencyCode(row.currency)) || row.price_amount!%100===0));
}
const zeroDecimal = new Set(["BIF","CLP","DJF","GNF","JPY","KMF","KRW","MGA","PYG","RWF","VND","VUV","XAF","XOF","XPF"]);
export function money(amount: number, currency: string) {
  const code=currencyCode(currency);
  if (!Number.isSafeInteger(amount) || amount < 0 || !/^[A-Z]{3}$/.test(code)) return "Price unavailable";
  // Stripe charge amounts use minor units; ISK and UGX use the compatibility
  // two-decimal API representation while their displayed currency is zero-decimal.
  const exponent=zeroDecimal.has(code)?0:["BHD","JOD","KWD","OMR","TND"].includes(code)?3:2;
  return new Intl.NumberFormat("en-US",{style:"currency",currency:code,currencyDisplay:"code"}).format(amount/10**exponent);
}
export function variantLabel(row: CatalogRow) {
  return Object.entries(row.option_values || {}).filter(([,v])=>typeof v==="string" && v.trim()).map(([k,v])=>`${k}: ${v}`).join(" · ") || row.sku;
}
export function priceGroups(product: Product, currency?: string) {
  const groups=new Map<string, number[]>();
  for (const variant of product.variants) if(isPriced(variant)) {
    const code=currencyCode(variant.currency);
    if (!currency || code===currency) groups.set(code,[...(groups.get(code)||[]),variant.price_amount]);
  }
  return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([code,amounts])=>({currency:code,min:Math.min(...amounts),max:Math.max(...amounts)}));
}
export function priceLabel(product: Product, currency?: string) {
  const groups=priceGroups(product,currency);
  return groups.length?groups.map(g=>g.min===g.max?money(g.min,g.currency):`${money(g.min,g.currency)} – ${money(g.max,g.currency)}`).join(" / "):"Price unavailable";
}
export function searchScore(product: Product, query: string): number {
  const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if(!terms.length) return 1;
  const name=product.name.toLowerCase();
  const searchable=[product.name,product.slug,departmentLabel(product.collection),product.description,product.content_short_description,...product.variants.map(v=>`${v.sku} ${variantLabel(v)}`)].filter(Boolean).join(" ").toLowerCase();
  if(!terms.every(t=>searchable.includes(t)))return 0;
  return 1+terms.reduce((score,term)=>score+(name.includes(term)?3:0),0)+(name.startsWith(query.trim().toLowerCase())?5:0);
}
export function imageMedia(product: Product) { return product.media.filter(m=>m.asset_url && m.media_type!=="video"); }
