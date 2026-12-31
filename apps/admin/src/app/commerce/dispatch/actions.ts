"use server";
import { redirect } from "next/navigation";
import { recordPlatformAudit } from "@/lib/platform-authority";
import { returnSteps, shipmentSteps, shipmentPatch } from "@/lib/dispatch";
import { loadWork } from "./data";

export async function advance(form:FormData) {
  const field=(key:string)=>String(form.get(key)??"").trim();
  const number=field("number"), next=field("next");
  const work=await loadWork(number);
  const location="/commerce/dispatch?number="+encodeURIComponent(number);
  const stale=location+"&error=review";
  if (!work || field("confirm")!=="yes" || field("orderVersion")!==work.order.updated_at) redirect(stale);
  const {db,actor,order,shipment,claims}=work;
  const claim=claims.find(c=>c.id===field("id"));
  const target=claim??shipment;
  const allowed=claim ? returnSteps(order,shipment,claim) : shipmentSteps(order,shipment);
  if (field("id")!==target.id || field("version")!==target.updated_at || !allowed.includes(next)) redirect(stale);
  const table=claim?"commerce_returns":"commerce_fulfillments";
  let patch;
  try {
    patch=claim?{status:next}:shipmentPatch(next,actor,field("carrier"),field("tracking"),new Date().toISOString());
  } catch { redirect(stale); }
  // Audit intent before mutation. Only a successful compare-and-set is a transition.
  const record={resourceType:table,resourceId:target.id,metadata:{from:target.status,to:next,version:target.updated_at}};
  let phase="intent";
  try {
    await recordPlatformAudit({...record,action:"commerce.transition.requested"});
    phase="write";
    const result=await db.from(table).update(patch).eq("id",target.id).eq("order_id",order.id)
    .eq("status",target.status).eq("updated_at",target.updated_at).select("id").single();
    if (result.error || result.data?.id!==target.id) throw Error("Unconfirmed transition");
    phase="completion";
    await recordPlatformAudit({...record,action:"commerce.transition.recorded"});
  } catch {
    // Never log provider responses, addresses, payment identifiers or form data.
    console.error("Commerce transition needs reconciliation", {table,phase});
    redirect(location+"&error="+phase);
  }
  redirect(location);
}
