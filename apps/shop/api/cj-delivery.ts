import { createRequire } from "node:module";
const selection = createRequire(import.meta.url)("@quincestone/config/cj-selection.json") as Listing[];

export interface Listing {
  pid:string; variantId:string|null; usdCents:number; mediaRights:string;
  verifiedDestinations:string[]; status:string;
}
export function canDeliver(sku:string, cents:number, country:string, listings:Listing[]=selection) {
  const matches=listings.filter(item=>item.variantId && "CJ-"+item.variantId===sku);
  if (matches.length!==1) return false;
  const [item]=matches;
  return item.status==="approved" && item.mediaRights==="approved" &&
    item.usdCents===cents && item.verifiedDestinations.includes(country);
}
