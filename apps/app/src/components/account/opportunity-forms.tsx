"use client";
import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { changeOpportunityAction, createOpportunityAction, type OpportunityActionResult } from "@/app/business/[workspace]/opportunities/actions";
import type { OpportunityCustomer, OpportunityRow } from "@/lib/business-opportunities";

const initial: OpportunityActionResult = {status:"idle"};
export function OpportunityCreateForm({ slug, requestScope, customers }: { slug: string; requestScope: string; customers: OpportunityCustomer[] }) {
  const router = useRouter();
  const [resetMessage,setResetMessage]=useState("");
  const scope = `quincestone:opportunity-request:v1:${requestScope}`;
  const [state,action,pending] = useActionState(async (_: OpportunityActionResult, form: FormData): Promise<OpportunityActionResult> => {
    let key: string;
    try {
      key = sessionStorage.getItem(scope) ?? crypto.randomUUID();
      sessionStorage.setItem(scope,key);
    } catch { return {status:"error",message:"Request recovery storage is unavailable. No request was sent."}; }
    form.set("request_id",key);
    try {
      const result = await createOpportunityAction(slug,form);
      if (result.status === "success") {
        try { if (sessionStorage.getItem(scope) === key) sessionStorage.removeItem(scope); } catch {}
        router.refresh();
      }
      return result;
    } catch { return {status:"error",message:"Could not confirm creation. Re-enter the same details to retry."}; }
  },initial);
  return <form action={action} className="panel" style={{display:"grid",gap:12,marginTop:20}}>
    <h2>New opportunity</h2>
    <label>Customer<select name="customer_id" required disabled={pending}><option value="">Select customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.full_name}</option>)}</select></label>
    <label>Opportunity title<input name="title" minLength={3} maxLength={160} required disabled={pending}/></label>
    <label>Currency<select name="currency" defaultValue="USD" disabled={pending}>{["USD","NGN","GBP","EUR"].map(c=><option key={c}>{c}</option>)}</select></label>
    <label>Estimated value (optional)<input name="amount" inputMode="decimal" placeholder="0.00" disabled={pending}/></label>
    <button className="button" disabled={pending || !customers.length} type="submit">{pending?"Recording…":"Create opportunity"}</button>
    {state.message && <p role={state.status==="error"?"alert":"status"}>{state.message}</p>}
    {state.status==="error" && <><p className="muted">Check recent opportunities before clearing a saved reference. Re-enter the original details to retry an uncertain request.</p><button className="button secondary" type="button" disabled={pending} onClick={()=>{try{sessionStorage.removeItem(scope);setResetMessage("Saved reference cleared. A new request will be created on the next submission.");}catch{setResetMessage("Could not clear the saved reference.");}}}>Clear saved request reference</button></>}
    {resetMessage && <p role="status">{resetMessage}</p>}
  </form>;
}
export function OpportunityCommands({slug,record,canPrepare}:{slug:string;record:OpportunityRow;canPrepare:boolean}) {
  const router=useRouter();
  const [state,action,pending]=useActionState(async (_:OpportunityActionResult,form:FormData):Promise<OpportunityActionResult>=>{
    try {const result=await changeOpportunityAction(slug,record.id,record.version,form);if(result.status==="success")router.refresh();return result;}catch{return {status:"error",message:"Unable to confirm change. Refresh before retrying."};}
  },initial);
  if(record.stage!=="new" && record.stage!=="qualified")return null;
  return <form action={action} className="actions" style={{flexWrap:"wrap"}}>
    {record.stage==="new" && <button className="button secondary" name="command" value="qualified" disabled={pending}>Qualify</button>}
    {record.stage==="qualified" && <button className="button" name="command" value="proposal" disabled={pending||!canPrepare}>Prepare Deal draft</button>}
    <button className="button secondary" name="command" value="lost" disabled={pending}>Mark lost</button>
    {state.message && <p role={state.status==="error"?"alert":"status"}>{state.message}</p>}
  </form>;
}
