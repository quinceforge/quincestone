"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dealUuid,getAppDealRoom,type DealScope } from "@/lib/app-deals";
import { commercialReviewEnabled,getCommercialReview } from "@/lib/commercial-review";
import { parseDealAmount } from "@/lib/deal-command-contract";
import type { DealCommandResult } from "./actions";
const fail=(message:string):DealCommandResult=>({status:"error",message});
const str=(form:FormData,key:string)=>{const v=form.get(key);return typeof v==="string"?v.trim():"";};
export async function executeCommercialReview(scope:DealScope,dealId:string,offerId:string,version:number,agreementId:string|null,hash:string|null,form:FormData):Promise<DealCommandResult>{
  if(!commercialReviewEnabled())return fail("Commercial review is not enabled.");
  if(!scope||!(scope.kind==="personal"||scope.kind==="shared"||(scope.kind==="business"&&typeof scope.slug==="string"&&scope.slug.length>0&&scope.slug.length<=250))||!dealUuid.test(dealId)||!dealUuid.test(offerId)||!Number.isInteger(version)||version<1)return fail("Refresh the deal before acting.");
  try{
    const room=await getAppDealRoom(scope,dealId);
    if(room.status!=="ready"||room.deal.status!=="ready_for_agreement"||!["owner","counterparty"].includes(room.side))return fail("Commercial authority could not be verified.");
    if(!room.offers.some(o=>o.id===offerId&&o.version===version&&o.status==="accepted"))return fail("Review the latest accepted offer.");
    const command=str(form,"command");
    if(!["prepare","acknowledge","invoice","delivery","cancellation","dispute"].includes(command))return fail("Unknown commercial action.");
    if(["prepare","invoice","delivery"].includes(command)&&room.side!=="owner")return fail("Owning team authority required.");
    if(str(form,"confirm")!=="yes")return fail("Confirm the requested action.");
    const review=await getCommercialReview(room);
    if(review.status!=="ready")return fail("Commercial records could not be verified.");
    if(command!=="prepare"&&(!review.agreement||review.agreement.id!==agreementId||review.agreement.snapshot_sha256!==hash))return fail("Review the exact agreement snapshot.");
    const requestId=str(form,"request_id"),label=str(form,"label"),date=str(form,"due_on");
    const isPlan=["invoice","delivery"].includes(command),isRequest=["cancellation","dispute"].includes(command);
    if((isPlan||isRequest)&&(!dealUuid.test(requestId)||!label||label.length>(isPlan?160:1000)))return fail("Enter a description and a valid reference.");
    if(isPlan&&date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))return fail("Enter a valid date.");
    let amount:number|null=null;
    if(command==="invoice"){
      if(!review.agreement||!["USD","NGN","GBP","EUR"].includes(review.agreement.currency))return fail("Currency requires a verified amount contract.");
      amount=parseDealAmount(str(form,"amount"));
      if(amount===null||amount<=0)return fail("Enter a positive draft amount.");
    }
    const client=await createClient();
    const {data,error}=await client.rpc("qs_commercial_review",{p_deal_id:dealId,p_offer_id:offerId,p_offer_version:version,p_command:command,p_agreement_id:agreementId,p_snapshot_sha256:hash,p_request_id:requestId||null,p_label:label||null,p_amount_minor:amount,p_due_on:isPlan&&date?date:null});
    if(error||typeof data!=="string"||!dealUuid.test(data))return fail("Action not confirmed. Refresh the record before retrying. Check amount, authority and current agreement.");
    const base=scope.kind==="business"?`/business/${encodeURIComponent(scope.slug)}/deals`:scope.kind==="shared"?"/account/deals/shared":"/account/deals";
    revalidatePath(base);revalidatePath(`${base}/${dealId}`);
    return {status:"success",message:"Record confirmed. No legal signature, payable invoice, payment or delivery has been recorded."};
  }catch{return fail("Action not confirmed. Refresh and reconcile the record before retrying.");}
}
