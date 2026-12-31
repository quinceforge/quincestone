"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { appDealsEnabled, dealUuid, getAppDealRoom, type DealScope } from "@/lib/app-deals";
import { parseDealAmount,QDE_NEGOTIATION_STATUSES,QDE_OPEN_OFFER_STATUSES,qdeAppCommandsEnabled } from "@/lib/deal-command-contract";

export type DealCommandResult={status:"idle"|"error"|"success";message?:string};
const fail=(message:string):DealCommandResult=>({status:"error",message});
const str=(form:FormData,name:string)=>{const value=form.get(name);return typeof value==="string"?value.trim():"";};
function scopeValid(scope:DealScope){
  return !!scope && (scope.kind==="personal"||scope.kind==="shared"||(scope.kind==="business"&&typeof scope.slug==="string"&&scope.slug.length>0&&scope.slug.length<=250));
}
function base(scope:DealScope){return scope.kind==="business"?`/business/${encodeURIComponent(scope.slug)}/deals`:scope.kind==="shared"?"/account/deals/shared":"/account/deals";}
const confirmed=(result:unknown,expected?:string)=>typeof result==="string"&&dealUuid.test(result)&&(!expected||expected===result);

export async function executeAppDealCommand(scope:DealScope,id:string,expectedOfferId:string|null,expectedVersion:number|null,form:FormData):Promise<DealCommandResult>{
  if(!appDealsEnabled()||!qdeAppCommandsEnabled())return fail("Negotiation commands are not enabled.");
  if(!scopeValid(scope)||typeof id!=="string"||!dealUuid.test(id))return fail("Deal access could not be verified.");
  if((expectedOfferId===null)!==(expectedVersion===null)||(expectedOfferId!==null&&(!dealUuid.test(expectedOfferId)||!Number.isInteger(expectedVersion)||expectedVersion!<1)))return fail("Refresh the offer before acting.");
  try{
    const room=await getAppDealRoom(scope,id);
    if(room.status!=="ready")return fail("Deal access could not be verified.");
    const {deal,side,actorId,participants,offers,decisions}=room;
    const command=str(form,"command");
    const owner=side==="owner",canNegotiate=owner||side==="counterparty";
    if(!canNegotiate)return fail("This account does not have negotiation authority.");
    const open=offers.find(o=>QDE_OPEN_OFFER_STATUSES.includes(o.status));
    const matches=(open?.id??null)===expectedOfferId&&(open?.version??null)===expectedVersion;
    const client=await createClient();
    let result:{data:unknown;error:unknown};let expected:string|undefined;let message:string;
    if(command==="propose"){
      if(!owner||deal.status!=="draft"||!participants.some(p=>["participant","counterparty"].includes(p.role)))return fail("A draft and an active counterparty are required.");
      if(str(form,"confirm")!=="yes")return fail("Confirm that you want to share this draft.");
      result=await client.rpc("propose_deal",{p_deal_id:id});expected=id;message="Proposal shared with authorized participants. No agreement or payment recorded.";
    }else if(command==="counter"){
      if(!QDE_NEGOTIATION_STATUSES.includes(deal.status)||!matches)return fail("The offer changed or the deal is not open. Review the latest version.");
      if(!["USD","NGN","GBP","EUR"].includes(deal.currency))return fail("This currency requires a separately verified amount contract.");
      const amount=parseDealAmount(str(form,"amount"));const summary=str(form,"summary");
      if(summary.length>4000||(amount===null&&open?.value_minor==null))return fail("Enter an amount and a summary of up to 4,000 characters.");
      result=await client.rpc("create_deal_counteroffer",{p_deal_id:id,p_counters_offer_id:expectedOfferId,p_counters_version:expectedVersion,p_value_minor:amount,p_currency:deal.currency,p_summary:summary||null,p_expires_at:null});message="New offer version recorded.";
    }else if(command==="accept"){
      if(!open||!matches||!["proposed","negotiating"].includes(deal.status)||!["proposed","counteroffer"].includes(open.status)||open.proposer_side===side||open.proposed_by===actorId||open.value_minor===null)return fail("This version is not available for your acceptance.");
      if(str(form,"confirm")!=="yes")return fail("Confirm acceptance of this exact offer version.");
      result=await client.rpc("accept_deal_offer",{p_offer_id:open.id,p_expected_version:expectedVersion});expected=open.id;message=`Version ${open.version} accepted. Ready for agreement; nothing has been signed or paid.`;
    }else if(command==="request"){
      if(!owner||!matches)return fail("Only the owning team may request approval on the current offer.");
      const title=str(form,"title"),maker=str(form,"decision_maker"),reason=str(form,"reason"),requestId=str(form,"request_id");
      if(!title||title.length>160||!dealUuid.test(maker)||maker===actorId||!dealUuid.test(requestId)||reason.length>1000)return fail("Provide a title, a different authorized decision maker, and a valid request reference.");
      result=await client.rpc("qs_request_deal_decision",{p_deal_id:id,p_title:title,p_offer_id:expectedOfferId,p_decision_maker:maker,p_reason:reason||null,p_request_id:requestId});message="Approval requested; no decision has been inferred.";
    }else if(command==="decide"){
      const decisionId=str(form,"decision_id"),outcome=str(form,"outcome"),reason=str(form,"reason");
      const decision=decisions.find(d=>d.id===decisionId);
      if(!owner||!decision||decision.decision_maker!==actorId||decision.requested_by===actorId||decision.status!=="requested"||!["approved","declined"].includes(outcome)||!reason||reason.length>1000)return fail("An assigned open decision and a reason are required.");
      result=await client.rpc("decide_deal_decision",{p_decision_id:decisionId,p_outcome:outcome,p_reason:reason});expected=decisionId;message="Authority decision recorded. This does not create an agreement.";
    }else if(command==="invite"){
      if(!owner)return fail("Only the owning team may invite participants.");
      const user=str(form,"user_id"),name=str(form,"display_name"),role=str(form,"role");
      if(!dealUuid.test(user)||user===actorId||!name||name.length>120||!["counterparty","observer"].includes(role))return fail("Provide a valid account ID, display name and participant role.");
      result=await client.rpc("invite_deal_participant",{p_deal_id:id,p_user_id:user,p_display_name:name,p_role:role,p_visibility:"shared"});message="Participant access recorded. Drafts remain private until proposed.";
    }else if(command==="remove"){
      const participantId=str(form,"participant_id");
      if(!owner||!participants.some(p=>p.id===participantId)||str(form,"confirm")!=="yes")return fail("Confirm removal of an active participant.");
      result=await client.rpc("remove_deal_participant",{p_participant_id:participantId});expected=participantId;message="Participant access removed.";
    }else return fail("Unknown negotiation command.");
    if(result.error||!confirmed(result.data,expected))return fail("Command could not be confirmed. Refresh the deal and reconcile the latest record before retrying.");
    revalidatePath(base(scope));revalidatePath(`${base(scope)}/${id}`);
    return {status:"success",message};
  }catch(error){
    if(error instanceof Error&&/^(Enter a nonnegative|Amount exceeds)/.test(error.message))return fail(error.message);
    return fail("Command could not be confirmed. Refresh the deal before retrying.");
  }
}
