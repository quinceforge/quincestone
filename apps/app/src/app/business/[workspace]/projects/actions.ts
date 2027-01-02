"use server";
import { revalidatePath } from "next/cache";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";
import { appDealsEnabled,dealUuid,getAppDealRoom,type DealScope } from "@/lib/app-deals";
import { executionEnabled } from "@/lib/business-execution";
export type ExecutionResult={status:"idle"|"success"|"error";message?:string};
const fail=(message:string):ExecutionResult=>({status:"error",message});
const commands=["create_project","project_state","create_task","import_milestone","task_state","assign_task","create_document","revise_document","share_progress"];
const fields=["title","description","body","due_on","assignee_id","customer_id","deal_id","source_plan_id","kind","state"];
export async function executeBusinessCommand(slug:string,command:string,projectId:string|null,recordId:string|null,version:number|null,form:FormData):Promise<ExecutionResult>{
 if(!executionEnabled())return fail("Business execution is not enabled.");
 if(typeof slug!=="string"||slug.length>80||!commands.includes(command)||(projectId!==null&&!dealUuid.test(projectId))||(recordId!==null&&!dealUuid.test(recordId))||(version!==null&&(!Number.isInteger(version)||version<1))||form.get("confirm")!=="yes")return fail("Refresh and confirm the action.");
 const requestId=form.get("request_id");if(typeof requestId!=="string"||!dealUuid.test(requestId))return fail("Request reference required.");
 try{
  const authority=await getAuthorizedBusinessBySlug(slug);if(!authority)return fail("Workspace access unavailable.");
  const payload:Record<string,string|number|null>={project_id:projectId,record_id:recordId,expected_version:version};
  for(const key of fields){const value=form.get(key);if(typeof value==="string"&&value.trim())payload[key]=value.trim();}
  if((payload.deal_id||["import_milestone","share_progress"].includes(command))&&!appDealsEnabled())return fail("Deals integration is not enabled.");
  if(JSON.stringify(payload).length>20000)return fail("Request is too long.");
  const client=await createClient();
  const {data,error}=await client.rpc("qs_business_execution",{p_workspace_id:authority.workspace.id,p_request_id:requestId,p_command:command,p_payload:payload});
  if(error||typeof data!=="string"||!dealUuid.test(data))return fail("Action not confirmed. Refresh and check the current record, authority and input before retrying.");
  const root=`/business/${encodeURIComponent(slug)}`;revalidatePath(root);revalidatePath(root+"/projects");if(projectId)revalidatePath(root+"/projects/"+projectId);
  return {status:"success",message:"Business record confirmed."};
 }catch{return fail("Action not confirmed. Refresh and reconcile the record before retrying.");}
}
export async function acknowledgePlanningUpdate(scope:DealScope,dealId:string,progressId:string,form:FormData):Promise<ExecutionResult>{
 if(!executionEnabled()||!appDealsEnabled()||!dealUuid.test(dealId)||!dealUuid.test(progressId)||form.get("confirm")!=="yes")return fail("Review and confirm the update.");
 try{
  const room=await getAppDealRoom(scope,dealId);if(room.status!=="ready"||room.side!=="counterparty")return fail("Counterparty access required.");
  const client=await createClient();
  const {data:progress,error}=await client.from("business_deal_progress").select("id").eq("id",progressId).eq("deal_id",dealId).maybeSingle();
  if(error||!progress)return fail("Update unavailable.");
  const result=await client.rpc("qs_ack_business_progress",{p_progress_id:progressId});
  if(result.error||typeof result.data!=="string"||!dealUuid.test(result.data))return fail("Acknowledgement not confirmed.");
  const base=scope.kind==="business"?`/business/${encodeURIComponent(scope.slug)}/deals`:scope.kind==="shared"?"/account/deals/shared":"/account/deals";
  revalidatePath(base+"/"+dealId);return {status:"success",message:"Planning update acknowledged. No agreement, acceptance of delivery or payment was recorded."};
 }catch{return fail("Acknowledgement not confirmed.");}
}
