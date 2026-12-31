"use client";
import { useActionState } from "react";
import { acceptOffer,createCounteroffer,proposeDeal,requestDecision,type DealActionState } from "./actions";
export type OpenOffer={id:string;version:number};
const noop=async():Promise<DealActionState>=>({});
export function DealActions({dealId,currency,status,openOffer}:{dealId:string;currency:string;status:string;openOffer:OpenOffer|null}){
  const [counter,counterAction,counterPending]=useActionState<DealActionState,FormData>(createCounteroffer.bind(null,dealId,openOffer?.id??null,openOffer?.version??null),{});
  const [accept,acceptAction,acceptPending]=useActionState<DealActionState,FormData>(openOffer?acceptOffer.bind(null,dealId,openOffer.id,openOffer.version):noop,{});
  const [proposal,proposeAction,proposePending]=useActionState<DealActionState,FormData>(proposeDeal.bind(null,dealId),{});
  const [decision,decisionAction,decisionPending]=useActionState<DealActionState,FormData>(requestDecision.bind(null,dealId),{});
  const draft=status==="draft";
  const acceptable=Boolean(openOffer)&&(status==="proposed"||status==="negotiating");
  return <section className="record-section"><p className="section-kicker">Commercial controls</p><h2>Prepare the next move</h2>
    {draft?<form action={proposeAction} className="deal-action-form"><strong>Share draft</strong><button className="button button-primary" disabled={proposePending}>{proposePending?"Sharing…":"Propose to participants"}</button><small aria-live="polite">{proposal.error||proposal.success||"Invited participants see nothing until the draft is proposed. Internal notes stay internal."}</small></form>:null}
    {acceptable&&openOffer?<form action={acceptAction} className="deal-action-form"><strong>Accept version {openOffer.version}</strong><button className="button button-primary" disabled={acceptPending}>{acceptPending?"Accepting…":`Accept version ${openOffer.version}`}</button><small aria-live="polite">{accept.error||accept.success||"Only the counterparty to this offer's author can accept, and only this exact version."}</small></form>:null}
    {!draft?<form action={counterAction} className="deal-action-form"><strong>New counteroffer{openOffer?` to version ${openOffer.version}`:""}</strong><div className="field-grid"><label>Value<input name="value" inputMode="decimal" placeholder="0.00"/></label><label>Currency<input name="currency" defaultValue={currency} readOnly/></label></div><label>Commercial rationale<textarea name="summary" rows={3} placeholder="What changes in this version?"/></label><button className="button button-primary" disabled={counterPending}>{counterPending?"Recording…":"Record counteroffer"}</button><small aria-live="polite">{counter.error||counter.success||"Creates a new offer version that supersedes the one shown. It does not accept or send the offer."}</small></form>:null}
    <form action={decisionAction} className="deal-action-form"><strong>Request authority</strong><label>Decision required<input name="title" required placeholder="Approve revised payment terms"/></label><label>Decision-maker user ID<input name="decisionMaker" required placeholder="Another owning-team member's user UUID"/></label><label>Reason<textarea name="reason" rows={3} placeholder="Why is authority required?"/></label><button className="button button-quiet" disabled={decisionPending}>{decisionPending?"Requesting…":"Request decision"}</button><small aria-live="polite">{decision.error||decision.success||"Only the assigned decision maker can later approve or decline. Nobody approves their own request."}</small></form>
  </section>
}
