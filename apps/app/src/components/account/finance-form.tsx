"use client";
import { useActionState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { executeFinanceCommand,type FinanceResult } from "@/app/business/[workspace]/finance/actions";
const initial:FinanceResult={status:"idle"};
export function FinanceForm({slug,requestScope,command,recordId=null,version=null,formKey="",label,confirmation,children}:{slug:string;requestScope:string;command:string;recordId?:string|null;version?:number|null;formKey?:string;label:string;confirmation:string;children?:ReactNode}){
 const router=useRouter();const key=`quincestone:finance:v1:${requestScope}:${command}:${recordId??"new"}:${version??"new"}:${formKey}`;
 const [state,action,pending]=useActionState(async(_:FinanceResult,f:FormData)=>{
  try{const id=sessionStorage.getItem(key)??crypto.randomUUID();sessionStorage.setItem(key,id);f.set("request_id",id);}catch{return {status:"error",message:"Request recovery unavailable. Nothing was sent."} as FinanceResult;}
  const result=await executeFinanceCommand(slug,command,recordId,version,f);
  if(result.status==="success"){try{sessionStorage.removeItem(key);}catch{}router.refresh();}
  return result;
 },initial);
 return <form action={action} style={{display:"grid",gap:10,marginTop:12}}>{children}<label><input type="checkbox" name="confirm" value="yes" required/> {confirmation}</label><button className="button secondary" type="submit" disabled={pending}>{pending?"Recording…":label}</button>{state.message&&<p role={state.status==="error"?"alert":"status"}>{state.message}</p>}{state.status==="error"&&<><p className="muted">Check existing records before clearing the saved request reference.</p><button type="button" className="button secondary" disabled={pending} onClick={()=>{try{sessionStorage.removeItem(key);router.refresh();}catch{}}}>Clear request reference</button></>}</form>;
}
