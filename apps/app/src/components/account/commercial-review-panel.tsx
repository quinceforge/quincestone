import { dealValueLabel,type AppDealRoom,type DealScope } from "@/lib/app-deals";
import { getCommercialReview } from "@/lib/commercial-review";
import { CommercialForm } from "./commercial-form";

function Snapshot({snapshot}:{snapshot:unknown}){
  if(!snapshot||typeof snapshot!=="object")return <p>Snapshot unavailable.</p>;
  const doc=snapshot as {title?:unknown;summary?:unknown;shared_terms?:unknown};
  const terms=Array.isArray(doc.shared_terms)?doc.shared_terms:[];
  return <div style={{overflowWrap:"anywhere"}}>
    <h3>{typeof doc.title==="string"?doc.title:"Accepted proposal"}</h3>
    <p>{typeof doc.summary==="string"?doc.summary:"No offer summary."}</p>
    <h3>Shared terms at preparation</h3>
    {terms.length===0?<p>No shared terms were captured.</p>:<ul>{terms.map((term,index)=><li key={index}><strong>{String(term?.label??"Term")}</strong> · {String(term?.status??"")}<p style={{whiteSpace:"pre-wrap"}}>{typeof term?.value?.text==="string"&&Object.keys(term.value).length===1?term.value.text:JSON.stringify(term?.value,null,2)}</p></li>)}</ul>}
  </div>;
}
export async function CommercialReviewPanel({scope,room}:{scope:DealScope;room:Extract<AppDealRoom,{status:"ready"}>}){
  const review=await getCommercialReview(room);
  const offer=room.offers.find(o=>o.status==="accepted");
  if(!offer)return null;
  if(review.status!=="ready")return <section className="panel" style={{marginTop:16}}><h2>Agreement and commercial review</h2><p role="status">{review.status==="disabled"?"Commercial review is awaiting verified activation.":"Commercial records could not be verified. Try again later."}</p></section>;
  const a=review.agreement,owner=room.side==="owner",actor=owner||room.side==="counterparty",open=room.deal.status==="ready_for_agreement";
  const context={scope,actorId:room.actorId,dealId:room.deal.id,offerId:offer.id,version:offer.version,agreementId:a?.id??null,hash:a?.snapshot_sha256??null};
  const both=review.acknowledgements.some(x=>x.side==="owner")&&review.acknowledgements.some(x=>x.side==="counterparty");
  return <section className="panel" style={{marginTop:16}}>
    <h2>Agreement and commercial review</h2><p className="muted">Prepare and acknowledge an immutable accepted-offer snapshot. These records do not constitute verified legal signatures or payable invoices.</p>
    {!a? <><p>No agreement review has been prepared for accepted version {offer.version}.</p>{open&&owner&&<CommercialForm context={context} command="prepare" label="Prepare agreement review" confirmation="Capture the current shared terms from this accepted offer version."/>}</>:<>
      <h3>Accepted offer version {a.offer_version}</h3><p>{dealValueLabel(a.value_minor,a.currency)}</p>
      <Snapshot snapshot={a.snapshot}/>
      <p style={{overflowWrap:"anywhere"}} className="muted">Snapshot fingerprint: {a.snapshot_sha256}</p>
      <h3>Party acknowledgements</h3><ul>{["owner","counterparty"].map(side=>{const ack=review.acknowledgements.find(x=>x.side===side);return <li key={side}>{side==="owner"?"Owning team":"Counterparty"}: {ack?<time dateTime={ack.acknowledged_at}>{new Date(ack.acknowledged_at).toLocaleDateString("en-US",{timeZone:"UTC"})}</time>:"Awaiting acknowledgement"}</li>;})}</ul>
      {open&&actor&&!review.acknowledgements.some(x=>x.side===room.side)&&<CommercialForm context={context} command="acknowledge" label="Acknowledge reviewed version" confirmation="I have reviewed this exact snapshot. This acknowledgement is not a verified legal signature."/>}
      {owner&&<><h3>Invoice planning</h3><p>Draft allocation: {dealValueLabel(review.invoiceTotal,a.currency)} of {dealValueLabel(a.value_minor,a.currency)}.</p><p className="muted">Not issued, not payable, and not collected revenue.</p>
      {review.invoices.length===0?<p>No invoice drafts.</p>:<ul>{review.invoices.map(d=><li key={d.id}>{d.label} · {dealValueLabel(d.amount_minor,d.currency)} · {d.due_on??"Due date not set"} · Draft</li>)}</ul>}
      {open&&both&&review.invoiceTotal<a.value_minor&&["USD","NGN","GBP","EUR"].includes(a.currency)&&<CommercialForm context={context} command="invoice" label="Create invoice draft" confirmation="Plan this amount only; do not issue an invoice or charge the customer."><label>Description<input name="label" required maxLength={160}/></label><label>Amount ({a.currency})<input name="amount" inputMode="decimal" required/></label><label>Planned due date<input name="due_on" type="date"/></label></CommercialForm>}
      <h3>Delivery planning</h3>{review.delivery.length===0?<p>No milestones planned.</p>:<ul>{review.delivery.map(d=><li key={d.id}>{d.label} · {d.due_on??"Date not set"} · Planned</li>)}</ul>}
      {open&&both&&<CommercialForm context={context} command="delivery" label="Add delivery milestone" confirmation="Record a plan, not actual delivery or completion."><label>Milestone<input name="label" required maxLength={160}/></label><label>Planned date<input name="due_on" type="date"/></label></CommercialForm>}
      {!both&&<p className="muted">Both party acknowledgements are required before invoice or milestone planning.</p>}</>}
      {actor&&<><h3>Commercial requests</h3>{review.requests.length===0?<p>No visible requests.</p>:<ul>{review.requests.map(r=><li key={r.id}><strong>{r.kind}</strong> · Recorded for review<p style={{overflowWrap:"anywhere"}}>{r.reason}</p></li>)}</ul>}
      {open&&(["cancellation","dispute"] as const).map(command=><CommercialForm key={command} context={context} command={command} label={command==="cancellation"?"Request cancellation":"Raise dispute"} confirmation="Submit for review only; do not cancel, refund or change deal status."><label>Reason<textarea name="label" required maxLength={1000} rows={3}/></label></CommercialForm>)}</>}
    </>}
  </section>;
}
