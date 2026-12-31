"use server";
import { revalidatePath } from "next/cache";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";
import { dealUuid } from "@/lib/app-deals";
import { financeEnabled,parseFinanceAmount } from "@/lib/business-finance";
export type FinanceResult={status:"idle"|"error"|"success";message?:string};
const fail=(message:string):FinanceResult=>({status:"error",message});
const commands=["record_expense","set_budget","approve_expense","reject_expense","record_settlement","void_expense"];
export async function executeFinanceCommand(slug:string,command:string,recordId:string|null,version:number|null,form:FormData):Promise<FinanceResult>{
 if(!financeEnabled()||typeof slug!=="string"||slug.length>80||!commands.includes(command)||(recordId!==null&&!dealUuid.test(recordId))||(version!==null&&(!Number.isInteger(version)||version<0))||form.get("confirm")!=="yes")return fail("Refresh and confirm the financial action.");
 const requestId=form.get("request_id");if(typeof requestId!=="string"||!dealUuid.test(requestId))return fail("Request reference unavailable.");
 try{
  const auth=await getAuthorizedBusinessBySlug(slug);if(!auth||!["owner","admin"].includes(auth.role))return fail("Financial owner or administrator access required.");
  const payload:Record<string,string|number|null>={record_id:recordId,expected_version:version};
  for(const k of ["project_id","title","category","currency","incurred_on","due_on","settled_on","reference","note"]){const v=form.get(k);if(typeof v==="string"&&v.trim())payload[k]=v.trim();}
  if(["record_expense","set_budget"].includes(command)){const amount=form.get("amount");if(typeof amount!=="string")return fail("Enter a valid amount.");payload.amount_minor=parseFinanceAmount(amount.trim());}
  // New budget selects a project and currency; expected version is zero. Revision
  // takes its exact version from the rendered report and never accepts arbitrary totals.
  if(JSON.stringify(payload).length>8000)return fail("Financial record exceeds the supported length.");
  const client=await createClient();
  const {data,error}=await client.rpc("qs_finance_command",{p_workspace_id:auth.workspace.id,p_request_id:requestId,p_command:command,p_payload:payload});
  if(error||typeof data!=="string"||!dealUuid.test(data))return fail("Financial record not confirmed. Refresh and reconcile the current state before retrying.");
  revalidatePath(`/business/${encodeURIComponent(slug)}/finance`);
  return {status:"success",message:"Record confirmed. This action did not move funds."};
 }catch{return fail("Financial record not confirmed. Check evidence, amount and authority.");}
}
