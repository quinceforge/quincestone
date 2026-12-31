"use client";
import { useActionState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { executeAppDealCommand,type DealCommandResult } from "@/app/account/deals/actions";
import type { AppDealRoom,DealScope } from "@/lib/app-deals";
import { QDE_OPEN_OFFER_STATUSES,QDE_NEGOTIATION_STATUSES } from "@/lib/deal-command-contract";
type Room=Extract<AppDealRoom,{status:"ready"}>;
const initial:DealCommandResult={status:"idle"};

function CommandForm({scope,room,command,label,children}:{scope:DealScope;room:Room;command:string;label:string;children?:ReactNode}){
  const router=useRouter();
  const open=room.offers.find(o=>QDE_OPEN_OFFER_STATUSES.includes(o.status));
  const storageKey=`quincestone:deal-approval:v1:${room.actorId}:${room.deal.id}`;
  const [state,action,pending]=useActionState(async(_:DealCommandResult,form:FormData):Promise<DealCommandResult>=>{
    form.set("command",command);
    let requestId:string|undefined;
    if(command==="request"){
      try{requestId=sessionStorage.getItem(storageKey)??crypto.randomUUID();sessionStorage.setItem(storageKey,requestId);form.set("request_id",requestId);}
      catch{return {status:"error",message:"Request recovery storage is unavailable. Nothing was sent."};}
    }
    try{
      const result=await executeAppDealCommand(scope,room.deal.id,open?.id??null,open?.version??null,form);
      if(result.status==="success"){
        if(requestId){try{if(sessionStorage.getItem(storageKey)===requestId)sessionStorage.removeItem(storageKey);}catch{}}
        router.refresh();
      }
      return result;
    }catch{return {status:"error",message:"Command could not be confirmed. Refresh and reconcile the record before retrying."};}
  },initial);
  return <form action={action} style={{display:"grid",gap:10,marginTop:18}}>
    {children}<button className="button" disabled={pending} type="submit">{pending?"Recording…":label}</button>
    {state.message&&<p role={state.status==="error"?"alert":"status"}>{state.message}</p>}
    {command==="request"&&state.status==="error"&&<><p className="muted">Check the decision history before clearing an uncertain request. Retrying the same details reuses its reference.</p><button type="button" className="button secondary" disabled={pending} onClick={()=>{try{sessionStorage.removeItem(storageKey);router.refresh();}catch{}}}>Clear saved approval request reference</button></>}
  </form>;
}
export function DealControls({scope,room}:{scope:DealScope;room:Room}){
  const {deal,side,actorId,participants,offers,decisions}=room;
  const owner=side==="owner",negotiator=owner||side==="counterparty";
  const open=offers.find(o=>QDE_OPEN_OFFER_STATUSES.includes(o.status));
  const hasCounterparty=participants.some(p=>["participant","counterparty"].includes(p.role));
  const canAccept=negotiator&&open&&["proposed","negotiating"].includes(deal.status)&&["proposed","counteroffer"].includes(open.status)&&open.proposer_side!==side&&open.proposed_by!==actorId&&open.value_minor!==null;
  const closed=["completed","declined","withdrawn","expired","cancelled"].includes(deal.status);
  const canRequest=owner&&["draft","proposed","negotiating","internal_review","awaiting_approval","ready_for_agreement"].includes(deal.status);
  if(!negotiator)return <div className="panel" style={{marginTop:16}}><h2>View only</h2><p>Your current role does not have negotiation authority.</p></div>;
  return <section className="panel" style={{marginTop:16}}>
    <h2>Commercial actions</h2>
    {owner&&deal.status==="draft"&&<>{hasCounterparty?<CommandForm scope={scope} room={room} command="propose" label="Share draft with participants"><label><input type="checkbox" name="confirm" value="yes" required/> I confirm this draft may be shared with its invited participants.</label></CommandForm>:<p className="muted">Invite a counterparty before sharing this draft.</p>}</>}
    {negotiator&&QDE_NEGOTIATION_STATUSES.includes(deal.status)&&["USD","NGN","GBP","EUR"].includes(deal.currency)&&<CommandForm scope={scope} room={room} command="counter" label={open?`Counter version ${open.version}`:"Record first offer"}><h3>New offer version</h3><label>Commercial value ({deal.currency})<input name="amount" inputMode="decimal" placeholder="0.00" required={open?.value_minor==null}/></label><label>Summary<textarea name="summary" maxLength={4000} rows={3}/></label><p className="muted">A new version supersedes the open offer; it does not create an agreement.</p></CommandForm>}
    {canAccept&&<CommandForm scope={scope} room={room} command="accept" label={`Accept version ${open.version}`}><h3>Accept current version</h3><label><input type="checkbox" name="confirm" value="yes" required/> I accept the recorded commercial offer version {open.version}. This is not the signing of an agreement or a payment.</label></CommandForm>}
    {canRequest&&<CommandForm scope={scope} room={room} command="request" label="Request approval"><h3>Request authority{open?` on version ${open.version}`:""}</h3><label>Decision required<input name="title" required maxLength={160}/></label><label>Decision maker’s authorized account ID<input name="decision_maker" required placeholder="Account UUID"/></label><label>Reason<textarea name="reason" maxLength={1000} rows={3}/></label><p className="muted">Assign another owning-team member. The database rejects self-approval and unauthorized decision makers.</p></CommandForm>}
    {owner&&decisions.filter(d=>d.status==="requested"&&d.decision_maker===actorId&&d.requested_by!==actorId).map(d=><CommandForm key={d.id} scope={scope} room={room} command="decide" label="Record decision"><h3>{d.title}</h3><input type="hidden" name="decision_id" value={d.id}/><label>Decision<select name="outcome" required><option value="">Choose outcome</option><option value="approved">Approve</option><option value="declined">Decline</option></select></label><label>Reason<textarea name="reason" required maxLength={1000} rows={3}/></label></CommandForm>)}
    {owner&&!closed&&<><CommandForm scope={scope} room={room} command="invite" label="Invite account to deal"><h3>Invite participant</h3><label>Account ID<input name="user_id" required placeholder="Account UUID"/></label><label>Display name<input name="display_name" required maxLength={120}/></label><label>Access role<select name="role"><option value="counterparty">Counterparty</option><option value="observer">Observer</option></select></label><p className="muted">This records account access, not an email invitation or notification.</p></CommandForm>
      {participants.map(p=><CommandForm key={p.id} scope={scope} room={room} command="remove" label={`Remove ${p.display_name}`}><input type="hidden" name="participant_id" value={p.id}/><label><input type="checkbox" name="confirm" value="yes" required/> Confirm removal of {p.display_name} ({p.role}).</label></CommandForm>)}</>}
    {deal.status==="ready_for_agreement"&&<div role="status"><h3>Ready for agreement</h3><p>The accepted offer is recorded. Signing, payment and fulfillment are not yet available in this workflow.</p></div>}
    {closed&&<p className="muted">This deal is closed.</p>}
  </section>;
}
