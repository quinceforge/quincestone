"use server";
import { minorUnits } from "@/lib/amount";
import { revalidatePath } from "next/cache";
import { rpc } from "@/lib/supabase/http";
import { commandErrorMessage } from "@/lib/supabase/command-error";
export type DealActionState={error?:string;success?:string};
const text=(f:FormData,k:string)=>{const v=f.get(k);return typeof v==="string"?v.trim():""};

// countersOfferId/countersVersion are bound when the room renders: they are the open offer
// the user is looking at. The database refuses the command if that offer has since changed.
export async function createCounteroffer(dealId:string,countersOfferId:string|null,countersVersion:number|null,_:DealActionState,form:FormData):Promise<DealActionState>{
  const amount = minorUnits(text(form,"value"));
  if (amount === undefined) return {error:"Enter a non-negative amount with up to two decimal places."};
  if (!["USD","NGN","GBP","EUR"].includes(text(form,"currency") || "USD")) return {error:"Select a supported currency."};
  if(countersVersion!==null&&!Number.isInteger(countersVersion))return {error:"Refresh the deal before recording a counteroffer."};
  try{
    await rpc<string>("create_deal_counteroffer",{p_deal_id:dealId,p_counters_offer_id:countersOfferId,p_counters_version:countersVersion,p_value_minor:amount,p_currency:text(form,"currency")||null,p_summary:text(form,"summary")||null,p_expires_at:null});
    revalidatePath(`/deals/${dealId}`);return {success:"Counteroffer recorded as a new immutable version."};
  }catch(e){return {error:commandErrorMessage(e,"Counteroffer failed.")}}
}
export async function acceptOffer(dealId:string,offerId:string,version:number,_:DealActionState,_form:FormData):Promise<DealActionState>{
  if(!offerId||!Number.isInteger(version)||version<1)return {error:"Refresh the deal before accepting."};
  try{
    await rpc<string>("accept_deal_offer",{p_offer_id:offerId,p_expected_version:version});
    revalidatePath(`/deals/${dealId}`);return {success:`Version ${version} accepted. The deal is ready for an agreement; nothing has been signed or paid.`};
  }catch(e){return {error:commandErrorMessage(e,"Acceptance failed.")}}
}
export async function proposeDeal(dealId:string,_:DealActionState,_form:FormData):Promise<DealActionState>{
  try{
    await rpc<string>("propose_deal",{p_deal_id:dealId});
    revalidatePath(`/deals/${dealId}`);return {success:"Draft shared with invited participants."};
  }catch(e){return {error:commandErrorMessage(e,"Proposal failed.")}}
}
export async function requestDecision(dealId:string,_:DealActionState,form:FormData):Promise<DealActionState>{try{await rpc<string>("request_deal_decision",{p_deal_id:dealId,p_title:text(form,"title"),p_offer_id:null,p_term_id:null,p_decision_maker:text(form,"decisionMaker")||null,p_reason:text(form,"reason")||null});revalidatePath(`/deals/${dealId}`);return {success:"Authority request recorded. No approval has been inferred."}}catch(e){return {error:commandErrorMessage(e,"Decision request failed.")}}}
