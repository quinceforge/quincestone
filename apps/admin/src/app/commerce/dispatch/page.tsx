import Link from "next/link";
import { requirePlatformRole } from "@/lib/platform-authority";
import { createCommerceAuthorityClient } from "@/lib/commerce";
import { addressLines, returnSteps, selectedSupplier, shipmentSteps, type Work } from "@/lib/dispatch";
import { loadWork } from "./data";
import { advance } from "./actions";

export const dynamic="force-dynamic";

function Controls({number,version,item,steps}:{number:number;version:string;item:Work;steps:string[]}) {
  if (!steps.length) return null;
  return <form className="draft-form" action={advance}>
    <input type="hidden" name="id" value={item.id}/>
    <input type="hidden" name="version" value={item.updated_at}/>
    <input type="hidden" name="orderVersion" value={version}/>
    <input type="hidden" name="number" value={number}/>
    {steps.includes("shipped") && <>
      <label>Carrier<input name="carrier" required maxLength={64}/></label>
      <label>Tracking number<input name="tracking" required pattern="[A-Za-z0-9\-]{5,80}"/></label>
    </>}
    <label><input type="checkbox" name="confirm" value="yes" required/> I verified the order and supporting evidence for this update.</label>
    {steps.map(step=><button className="draft-submit" key={step} name="next" value={step}>Record {step.replaceAll("_"," ")}</button>)}
  </form>;
}

async function Queue() {
  const db=createCommerceAuthorityClient();
  const result=await db.from("commerce_orders").select("order_number,commerce_fulfillments!inner(status),commerce_returns(status)")
    .not("paid_at","is",null).eq("currency","USD").order("paid_at",{ascending:false}).limit(100);
  if(result.error) return <p role="alert">Queue unavailable.</p>;
  return <section><h2>Latest paid USD orders</h2>
    {result.data.map(row=><p key={row.order_number}>
      <Link href={"/commerce/dispatch?number="+row.order_number}>Order #{row.order_number}</Link>
      {" · "}{[row.commerce_fulfillments].flat().map(s=>s.status).join(", ")}
      {row.commerce_returns.map(c=>" · Return "+c.status.replaceAll("_"," "))}
    </p>)}
    {!result.data.length && <p>No paid orders in this queue.</p>}
  </section>;
}

async function Detail({number}:{number:string}) {
  const work=await loadWork(number);
  if(!work) return <p role="alert">Check the order number, verified payment, refunds and fulfillment record.</p>;
  const {order,shipment,claims}=work;
  const steps=shipmentSteps(order,shipment);
  const address=addressLines(order);
  return <>
    <section className="section"><h2>Order #{number} · {shipment.status}</h2>
      {order.commerce_order_items.map((line,i)=><p key={i}>{line.quantity} × {line.sku} · Supplier SKU {selectedSupplier(line)??"requires review"}</p>)}
      {["reviewing","approved","ordered","processing"].includes(shipment.status) &&
        (address.length?<address>{address.map((line,i)=><div key={i}>{line}</div>)}</address>:<p>Delivery address incomplete. Hold for review.</p>)}
      {shipment.tracking_number && <p>{shipment.carrier} · {shipment.tracking_number}</p>}
      {!steps.length && shipment.status!=="delivered" && <p>Hold for review. Check address, supplier approval, items and totals.</p>}
      <Controls number={order.order_number} version={order.updated_at} item={shipment} steps={steps}/>
    </section>
    {claims.map(c=><section className="section" key={c.id}><h2>Return · {c.status.replaceAll("_"," ")}</h2>
      <p>{c.reason}</p><Controls number={order.order_number} version={order.updated_at} item={c} steps={returnSteps(order,shipment,c)}/>
    </section>)}
  </>;
}

export default async function Dispatch({searchParams}:{searchParams:Promise<{number?:string;error?:string}>}) {
  await requirePlatformRole("admin");
  const query=await searchParams;
  return <main className="main"><div className="content">
    <Link href="/commerce">Commerce</Link><h1>Shipments and returns</h1>
    <p>Record verified events only. These controls never buy goods, pay suppliers or issue refunds.</p>
    <form method="get" className="draft-form"><label>Order number<input name="number" required pattern="[1-9][0-9]{0,14}"/></label><button>Find order</button></form>
    {query.error && <p role="alert">{query.error==="completion"
      ? "The record changed, but the completion audit was not confirmed. Do not repeat the update. Reconcile the audit trail."
      : "Update unconfirmed. Review the current record and audit history before retrying."}</p>}
    {typeof query.number==="string"?<Detail number={query.number}/>:<Queue/>}
  </div></main>;
}
