import Link from "next/link";
import { redirect } from "next/navigation";
import { readReceipt } from "../lib/receipt";
import { returnIdentity } from "../../api/receipt";
import { OrderUpdates } from "./OrderUpdates";

const reasons = ["Damaged on arrival","Wrong item","Item did not match its description","Changed my mind","Other"];

async function requestReturn(reference:string,form:FormData) {
  "use server";
  const receipt=await readReceipt(reference);
  const reason=form.get("reason");
  if (!receipt?.eligible || typeof reason!=="string" || !reasons.includes(reason)) redirect("/order/"+reference+"?request=check");
  const {db,order}=receipt;
  // One full-order case per order. Never overwrite a prior review on retry.
  const {error}=await db.from("commerce_returns").insert({
    id:returnIdentity(order.id),order_id:order.id,customer_id:order.customer_id,status:"requested",reason
  });
  redirect("/order/"+reference+(error?"?request=check":""));
}

export async function OrderReceipt({reference,failed,children}:{reference:string;failed:boolean;children:React.ReactNode}) {
  const receipt=await readReceipt(reference);
  if (!receipt) return <>{children}<OrderUpdates message="If you checked out on this device, this page will refresh while open."/></>;
  const {shipment,claim,payment,order,eligible}=receipt;
  const amount = new Intl.NumberFormat("en-US",{currency:order.currency,style:"currency"}).format(order.total_amount/100);
  const message = [payment==="succeeded"?"Payment verified":payment.replaceAll("_"," "),
    shipment?"Shipment "+shipment.status.replaceAll("_"," "):"",claim?"Return "+claim.status.replaceAll("_"," "):""].filter(Boolean).join(" · ");
  return <section className="shop-status-page">
    <small>Order #{reference} · Original total {amount}</small>
    <h1>Order updates</h1>
    <OrderUpdates message={message}/>
    {shipment && ["shipped","delivered"].includes(shipment.status) && shipment.tracking_number &&
      <p>{shipment.carrier} tracking number <strong>{shipment.tracking_number}</strong></p>}
    <p>Bookmark this page on this device. Updates refresh while it’s open. Access expires 60 days after checkout or when you clear cookies.</p>
    {failed && !claim && <p role="alert">We couldn’t confirm your return. Please contact support.</p>}
    {eligible && <form action={requestReturn.bind(null,reference)}>
      <h2>Request a full return</h2>
      <label>Reason<select name="reason" required defaultValue=""><option value="">Choose a reason</option>
        {reasons.map(reason=><option key={reason}>{reason}</option>)}</select></label>
      <p>For individual items, contact support. Wait for approval and shipping instructions before sending anything.</p>
      <button className="action">Request review</button>
    </form>}
    {claim && <p>Contact support with your order number for next steps. Return approval does not confirm a refund.</p>}
    <Link href="/support">Get help with this order</Link>
  </section>;
}
