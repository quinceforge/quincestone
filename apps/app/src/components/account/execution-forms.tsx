"use client";
import { useActionState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { executeBusinessCommand,acknowledgePlanningUpdate,type ExecutionResult } from "@/app/business/[workspace]/projects/actions";
import type { DealScope } from "@/lib/app-deals";
const initial:ExecutionResult={status:"idle"};
export function ExecutionForm({slug,requestScope,command,projectId=null,recordId=null,version=null,label,confirmation,children,formKey=""}:{slug:string;requestScope:string;command:string;projectId?:string|null;recordId?:string|null;version?:number|null;label:string;confirmation:string;children?:ReactNode;formKey?:string}){
 const router=useRouter();
 const key=`quincestone:execution:v1:${requestScope}:${command}:${projectId??"new"}:${recordId??"new"}:${version??"new"}:${formKey}`;
 const [state,action,pending]=useActionState(async(_:ExecutionResult,form:FormData)=>{
  try{const id=sessionStorage.getItem(key)??crypto.randomUUID();sessionStorage.setItem(key,id);form.set("request_id",id);}
  catch{return {status:"error",message:"Request recovery unavailable. Nothing was sent."} as ExecutionResult;}
  try{
   const result=await executeBusinessCommand(slug,command,projectId,recordId,version,form);
   if(result.status==="success"){try{sessionStorage.removeItem(key);}catch{} router.refresh();}
   return result;
  }catch{return {status:"error",message:"Action not confirmed. Refresh before retrying."} as ExecutionResult;}
 },initial);
 return <form action={action} style={{display:"grid",gap:10,marginTop:12}}>
  {children}<label><input type="checkbox" name="confirm" value="yes" required/> {confirmation}</label>
  <button type="submit" className="button secondary" disabled={pending}>{pending?"Recording…":label}</button>
  {state.message&&<p role={state.status==="error"?"alert":"status"}>{state.message}</p>}
  {state.status==="error"&&<><p className="muted">Retrying unchanged details reuses the saved request reference. Check saved records before clearing an uncertain request.</p><button type="button" className="button secondary" disabled={pending} onClick={()=>{try{sessionStorage.removeItem(key);router.refresh();}catch{}}}>Clear saved request reference</button></>}
 </form>;
}
export function ProgressAckForm({scope,dealId,progressId}:{scope:DealScope;dealId:string;progressId:string}){
 const router=useRouter();
 const [state,action,pending]=useActionState(async(_:ExecutionResult,form:FormData)=>{
  const result=await acknowledgePlanningUpdate(scope,dealId,progressId,form);if(result.status==="success")router.refresh();return result;
 },initial);
 return <form action={action} style={{display:"grid",gap:8,marginTop:8}}><label><input type="checkbox" name="confirm" value="yes" required/> I have reviewed this planning update; this is not delivery acceptance.</label><button className="button secondary" disabled={pending}>Acknowledge update</button>{state.message&&<p role={state.status==="error"?"alert":"status"}>{state.message}</p>}</form>;
}
