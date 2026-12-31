"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dealUuid,getAppDealRoom,type DealScope } from "@/lib/app-deals";

type Outcome={status:"idle"|"error"|"success";message?:string;checkoutUrl?:string};
const fail=(message:string):Outcome=>({status:"error",message});
const DEV="https://izzmxfbgzoiftigzuryg.supabase.co";
export async function executeSandboxPayment(scope:DealScope,dealId:string,command:string,recordId:string,form:FormData):Promise<Outcome>{
  if(process.env.QUINCESTONE_QDE_SANDBOX_PAYMENTS_ENABLED!=="true"||process.env.NEXT_PUBLIC_SUPABASE_URL!==DEV)return fail("Sandbox payments are not enabled.");
  if(!scope||!["personal","business","shared"].includes(scope.kind)||(scope.kind==="business"&&typeof scope.slug!=="string")||!dealUuid.test(dealId)||!dealUuid.test(recordId)||form.get("confirm")!=="yes")return fail("Review and confirm the sandbox action.");
  try{
    const room=await getAppDealRoom(scope,dealId);
    if(room.status!=="ready"||room.deal.status!=="ready_for_agreement")return fail("Deal authority could not be confirmed.");
    const client=await createClient();
    if(command==="issue"&&room.side==="owner"){
      const {data:draft,error}=await client.from("deal_invoice_drafts").select("id").eq("deal_id",dealId).eq("id",recordId).maybeSingle();
      if(error||!draft)return fail("Invoice draft is not available.");
      const result=await client.rpc("qs_issue_sandbox_invoice",{p_draft_id:recordId});
      if(result.error||typeof result.data!=="string"||!dealUuid.test(result.data))return fail("Sandbox issuance not confirmed.");
      const base=scope.kind==="business"?`/business/${encodeURIComponent(scope.slug)}/deals`:scope.kind==="shared"?"/account/deals/shared":"/account/deals";
      revalidatePath(`${base}/${dealId}`);
      return {status:"success",message:"Sandbox invoice issued. No real payment is due."};
    }
    if(command==="checkout"&&room.side==="counterparty"){
      const {data:invoice,error}=await client.from("deal_sandbox_invoices").select("id,payer_id").eq("deal_id",dealId).eq("id",recordId).maybeSingle();
      if(error||invoice?.payer_id!==room.actorId)return fail("Only the designated sandbox payer may continue.");
      const {data:{session}}=await client.auth.getSession();
      if(!session||session.user.id!==room.actorId)return fail("Sign in again.");
      const api=new URL(process.env.QUINCESTONE_QDE_SANDBOX_API_URL??"");
      if(api.protocol!=="https:"||api.username||api.password||api.search||api.hash||api.pathname!=="/v1/qde/sandbox/checkout"||api.hostname==="api.quincestone.com")return fail("Sandbox API not configured.");
      const response=await fetch(api,{method:"POST",headers:{authorization:`Bearer ${session.access_token}`,"content-type":"application/json"},body:JSON.stringify({invoice_id:recordId}),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
      if(!response.ok)return fail("Checkout could not be confirmed. Refresh before retrying.");
      const result=await response.json();
      const url=new URL(result.checkout_url);
      if(result.sandbox!==true||url.protocol!=="https:"||url.hostname!=="checkout.stripe.com"||url.username||url.password||url.port)return fail("Checkout destination could not be verified.");
      return {status:"success",checkoutUrl:url.href,message:"Sandbox checkout is ready."};
    }
    return fail("This account cannot perform the requested action.");
  }catch{return fail("Sandbox action was not confirmed. Refresh before retrying.");}
}
