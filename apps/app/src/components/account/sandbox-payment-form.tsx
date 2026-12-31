"use client";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import type { DealScope } from "@/lib/app-deals";
import { executeSandboxPayment } from "@/app/account/deals/sandbox-payment-actions";
export function SandboxPaymentForm({scope,dealId,recordId,command}:{scope:DealScope;dealId:string;recordId:string;command:"issue"|"checkout"}){
  const router=useRouter();
  const [state,action,pending]=useActionState(async(_:Awaited<ReturnType<typeof executeSandboxPayment>>,form:FormData)=>{
    const result=await executeSandboxPayment(scope,dealId,command,recordId,form);
    if(result.status==="success"){if(result.checkoutUrl)window.location.assign(result.checkoutUrl);else router.refresh();}
    return result;
  },{status:"idle"});
  return <form action={action} style={{display:"grid",gap:8,marginTop:8}}>
    <label><input type="checkbox" name="confirm" value="yes" required/> I understand this is a sandbox test and not a real charge.</label>
    <button type="submit" className="button secondary" disabled={pending}>{pending?"Confirming…":command==="issue"?"Issue sandbox invoice":"Open sandbox checkout"}</button>
    {state.message&&<p role={state.status==="error"?"alert":"status"}>{state.message}</p>}
  </form>;
}
