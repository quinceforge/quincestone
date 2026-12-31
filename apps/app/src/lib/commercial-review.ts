import { createClient } from "@/lib/supabase/server";
import type { AppDealRoom } from "@/lib/app-deals";

export const commercialReviewEnabled = () => process.env.QUINCESTONE_QDE_COMMERCIAL_REVIEW_ENABLED === "true";
export type AgreementReview = {id:string; offer_id:string; offer_version:number; currency:string; value_minor:number; snapshot:unknown; snapshot_sha256:string; prepared_at:string};
type Acknowledgement = {id:string;side:string;acknowledged_at:string};
type Draft = {id:string;label:string;amount_minor:number;currency:string;due_on:string|null};
type Plan = {id:string;label:string;due_on:string|null};
type Request = {id:string;kind:string;reason:string;created_at:string};
export type CommercialReview = {status:"disabled"|"unavailable"} | {status:"ready";agreement:AgreementReview|null;acknowledgements:Acknowledgement[];invoices:Draft[];delivery:Plan[];requests:Request[];invoiceTotal:number};
export async function getCommercialReview(room:Extract<AppDealRoom,{status:"ready"}>):Promise<CommercialReview>{
  if(!commercialReviewEnabled())return {status:"disabled"};
  const client=await createClient();
  const accepted=room.offers.find(o=>o.status==="accepted");
  if(!accepted)return {status:"ready",agreement:null,acknowledgements:[],invoices:[],delivery:[],requests:[],invoiceTotal:0};
  const {data:agreement,error}=await client.from("deal_agreement_reviews").select("id,offer_id,offer_version,currency,value_minor,snapshot,snapshot_sha256,prepared_at").eq("deal_id",room.deal.id).eq("offer_id",accepted.id).maybeSingle();
  if(error)return {status:"unavailable"};
  if(!agreement)return {status:"ready",agreement:null,acknowledgements:[],invoices:[],delivery:[],requests:[],invoiceTotal:0};
  const [ack,invoices,delivery,requests]=await Promise.all([
    client.from("deal_agreement_acknowledgements").select("id,side,acknowledged_at").eq("agreement_id",agreement.id),
    client.from("deal_invoice_drafts").select("id,label,amount_minor,currency,due_on").eq("agreement_id",agreement.id).order("created_at").limit(1000),
    client.from("deal_delivery_plans").select("id,label,due_on").eq("agreement_id",agreement.id).order("created_at").limit(1000),
    client.from("deal_commercial_requests").select("id,kind,reason,created_at").eq("agreement_id",agreement.id).order("created_at",{ascending:false}).limit(1000)
  ]);
  if([ack,invoices,delivery,requests].some(r=>r.error||!r.data))return {status:"unavailable"};
  const invoiceTotal=invoices.data!.reduce((sum,d)=>sum+d.amount_minor,0);
  if(!Number.isSafeInteger(invoiceTotal)||invoiceTotal>agreement.value_minor)return {status:"unavailable"};
  return {status:"ready",agreement,acknowledgements:ack.data!,invoices:invoices.data!,delivery:delivery.data!,requests:requests.data!,invoiceTotal};
}
