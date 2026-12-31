"use client";
import { useActionState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { DealScope } from "@/lib/app-deals";
import { executeCommercialReview } from "@/app/account/deals/commercial-actions";
import type { DealCommandResult } from "@/app/account/deals/actions";

type Context={scope:DealScope;actorId:string;dealId:string;offerId:string;version:number;agreementId:string|null;hash:string|null};
export function CommercialForm({context,command,label,children,confirmation}:{context:Context;command:string;label:string;children?:ReactNode;confirmation:string}){
  const router=useRouter();
  const storageKey=`quincestone:commercial:v1:${context.actorId}:${context.dealId}:${context.agreementId??"new"}:${command}`;
  const tracked=["invoice","delivery","cancellation","dispute"].includes(command);
  const [state,action,pending]=useActionState(async(_:DealCommandResult,form:FormData):Promise<DealCommandResult>=>{
    form.set("command",command);
    if(tracked){
      try{const id=sessionStorage.getItem(storageKey)??crypto.randomUUID();sessionStorage.setItem(storageKey,id);form.set("request_id",id);}
      catch{return {status:"error",message:"Request recovery is unavailable; nothing was sent."};}
    }
    try{
      const result=await executeCommercialReview(context.scope,context.dealId,context.offerId,context.version,context.agreementId,context.hash,form);
      if(result.status==="success"){if(tracked){try{sessionStorage.removeItem(storageKey);}catch{}}router.refresh();}
      return result;
    }catch{return {status:"error",message:"Record not confirmed. Refresh and reconcile before retry."};}
  },{status:"idle"} as DealCommandResult);
  return <form action={action} style={{display:"grid",gap:10,marginTop:18}}>
    {children}<label><input type="checkbox" name="confirm" value="yes" required/> {confirmation}</label>
    <button type="submit" className="button" disabled={pending}>{pending?"Recording…":label}</button>
    {state.message&&<p role={state.status==="error"?"alert":"status"}>{state.message}</p>}
    {tracked&&state.status==="error"&&<><p className="muted">An uncertain request retains its reference. Check the recorded history before clearing it.</p><button type="button" className="button secondary" disabled={pending} onClick={()=>{try{sessionStorage.removeItem(storageKey);router.refresh();}catch{}}}>Clear saved request reference</button></>}
  </form>;
}
