"use server";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCJDevClient } from "@/lib/cj-dev";
import { quoteRetail } from "@/lib/cj-fixed";
import { requirePlatformRole } from "@/lib/platform-authority";
import { createCommerceClient } from "@/lib/commerce";
import { parseProductDraft } from "@/lib/product-draft";

function field(form: FormData, name: string, limit: number) {
  const v = form.get(name);
  if (typeof v !== "string" || !v.trim() || v.length > limit) throw new Error("Invalid sourcing form.");
  return v.trim();
}
function amount(form: FormData, name: string) {
  const v = field(form,name,9);
  if (!/^\d+$/.test(v)) throw new Error("Enter whole-number minor units and basis points.");
  return Number(v);
}
export async function createCJDraft(_state: {error: string}, form: FormData): Promise<{error: string}> {
  // Authorization is checked before any external calls or draft mutation.
  try { await requirePlatformRole("operator"); } catch { return {error:"Platform operator authority required."}; }
  let productId: string;
  try {
    if (field(form,"confirm",10)!=="yes") throw new Error("Confirm the private draft.");
    const vid = field(form,"vid",64), destination = field(form,"destination",2), method = field(form,"method",50);
    const cj = getCJDevClient();
    // Fresh server-authoritative variant and destination-specific freight, not browser price.
    const variant = await cj.variant(vid);
    const methods = (await cj.freight(vid,"CN",destination)).filter(m=>m.method===method);
    if (methods.length !== 1) throw new Error("Recheck the shipping method.");
    if (variant.stock === null || variant.stock <= 0) throw new Error("Warehouse availability needs review.");
    const economics = quoteRetail(variant.pid,{
      productMinor:variant.productMinor, shippingMinor:methods[0].shippingMinor,
      fixedExpenseMinor:amount(form,"fixedExpenseMinor"), variableFeeBps:amount(form,"variableFeeBps"), targetMarginBps:amount(form,"targetMarginBps")
    });
    // Deterministic private draft identity: retries cannot create another SKU.
    const hash = createHash("sha256").update(variant.vid).digest("hex").slice(0,32);
    if (amount(form,"reviewedProduct") !== variant.productMinor ||
        amount(form,"reviewedFreight") !== methods[0].shippingMinor ||
        amount(form,"reviewedRetail") !== economics.retailMinor) {
      return {error:"The quote changed. Refresh sourcing and review the new USD price."};
    }
    const draft = new FormData();
    draft.set("slug","cj-"+hash);
    draft.set("sku","CJ-"+variant.vid);
    draft.set("name",field(form,"name",160));
    draft.set("headline",field(form,"headline",160));
    draft.set("description",field(form,"description",2000));
    draft.set("collection",field(form,"collection",10));
    draft.set("currency","USD");
    draft.set("price",String(economics.retailMinor));
    const supabase = await createCommerceClient();
    const {data,error} = await supabase.rpc("commerce_create_product_draft",parseProductDraft(draft));
    if (error?.code === "23505") return {error:"This CJ variant already has a draft identity. Inspect Commerce before retrying."};
    if (error || typeof data !== "string" || !/^[0-9a-f-]{36}$/i.test(data)) throw new Error("Draft could not be confirmed.");
    productId=data;
  } catch { return {error:"CJ draft could not be confirmed. Check availability, fresh quote, economics and catalogue before retrying."}; }
  // No supplier selection/approval, media rights or publication is inferred.
  revalidatePath("/commerce");
  redirect("/commerce/products/"+productId);
}
