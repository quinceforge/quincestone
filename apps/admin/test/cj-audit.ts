import type { CJClient } from "../src/lib/cj-commerce";
import { quoteAtPrice } from "../src/lib/cj-pricing";

type Listing = { pid:string; variantId:string|null; candidateSku?:string; usdCents:number };
type Reader = Pick<CJClient,"variants"|"variant"|"freight">;

// A country quote for one unit is evidence for review only. Never mutate the
// selection or infer address coverage, rights or approval from a successful call.
export async function inspectListing(client:Reader, item:Listing, country:string, zip?:string) {
  const variants = await client.variants(item.pid);
  if (!variants.length || variants.some(v=>v.pid!==item.pid) ||
      new Set(variants.map(v=>v.vid)).size!==variants.length) throw Error("Ambiguous catalogue");
  const candidates = variants.map(({vid,sku,title})=>({vid,sku,title}));
  // A supplier SKU can locate a candidate for inspection, never authorize sale.
  const matches = item.candidateSku===undefined
    ? variants.filter(v=>v.vid===item.variantId)
    : variants.filter(v=>v.sku===item.candidateSku);
  const chosen = matches.length===1 ? matches[0] : undefined;
  if (chosen && item.variantId!==null && chosen.vid!==item.variantId)
    throw Error("SKU and selected variant disagree");
  if (!chosen) return {status:"BLOCKED", reason:"Select exact variant", candidates};
  const detail = await client.variant(chosen.vid);
  if (detail.pid!==item.pid || detail.vid!==chosen.vid || detail.sku!==chosen.sku ||
      detail.productMinor!==chosen.productMinor) throw Error("Variant changed");
  if (!detail.stock) return {status:"BLOCKED", reason:"CN stock unavailable", detail};
  const rates = await client.freight(detail.vid,"CN",country,zip);
  const methods = rates.filter(rate=>{
    if (rates.filter(r=>r.method===rate.method).length!==1) return false;
    try {
      quoteAtPrice(item.usdCents,{productMinor:detail.productMinor,shippingMinor:rate.shippingMinor,
        fixedExpenseMinor:30,variableFeeBps:290,targetMarginBps:1000});
      return true;
    } catch { return false; }
  });
  return {status:methods.length?"QUOTED":"BLOCKED",detail,methods};
}
