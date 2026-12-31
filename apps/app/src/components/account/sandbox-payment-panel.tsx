import { createClient } from "@/lib/supabase/server";
import { dealValueLabel,type AppDealRoom,type DealScope } from "@/lib/app-deals";
import { getCommercialReview } from "@/lib/commercial-review";
import { SandboxPaymentForm } from "./sandbox-payment-form";

export async function SandboxPaymentPanel({scope,room}:{scope:DealScope;room:Extract<AppDealRoom,{status:"ready"}>}){
  if(process.env.QUINCESTONE_QDE_SANDBOX_PAYMENTS_ENABLED!=="true"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://izzmxfbgzoiftigzuryg.supabase.co"||!["owner","counterparty"].includes(room.side))return null;
  const review=await getCommercialReview(room);
  if(review.status!=="ready"||!review.agreement)return null;
  const client=await createClient();
  const {data,error}=await client.from("deal_sandbox_invoices").select("id,draft_id,payer_id,amount_minor,currency,status,issued_at,paid_at").eq("deal_id",room.deal.id).eq("agreement_id",review.agreement.id).order("issued_at").limit(100);
  if(error||!data)return <section className="panel"><h2>Sandbox payments</h2><p role="alert">Payment records unavailable.</p></section>;
  const owner=room.side==="owner",open=room.deal.status==="ready_for_agreement";
  return <section className="panel" style={{marginTop:16}}>
    <h2>Sandbox billing and payments</h2><p className="muted">Test records only. No real invoice, charge, revenue or legal execution.</p>
    {data.length===0?<p>No sandbox invoices.</p>:data.map(i=><article key={i.id}>
      <h3>{dealValueLabel(i.amount_minor,i.currency)} · {i.status==="paid"?"Sandbox payment confirmed":i.status}</h3>
      <p>Test invoice reference: <span style={{overflowWrap:"anywhere"}}>{i.id}</span></p>
      {i.status==="paid"&&i.paid_at&&<p>Provider-confirmed test receipt · <time dateTime={i.paid_at}>{new Date(i.paid_at).toLocaleString("en-US",{timeZone:"UTC"})} UTC</time></p>}
      {open&&!owner&&i.payer_id===room.actorId&&["issued","pending"].includes(i.status)&&<SandboxPaymentForm scope={scope} dealId={room.deal.id} recordId={i.id} command="checkout"/>}
      {i.status==="failed"||i.status==="expired"?<p className="muted">This test attempt is closed; request operator review.</p>:null}
    </article>)}
    {owner&&open&&review.requests.length===0&&review.invoices.filter(d=>d.currency==="USD"&&d.amount_minor<=99999999&&!data.some(i=>i.draft_id===d.id)).map(d=><article key={d.id}>
      <h3>{d.label} · {dealValueLabel(d.amount_minor,d.currency)}</h3>
      <SandboxPaymentForm scope={scope} dealId={room.deal.id} recordId={d.id} command="issue"/>
    </article>)}
  </section>;
}
