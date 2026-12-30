"use client";

import { useActionState, useState } from "react";
import { draftDepartments } from "@/lib/product-draft";
import { quoteAtPrice } from "@/lib/cj-pricing";
import { createCJDraft } from "./actions";

export function CJDraftForm({fixedPrice,vid,destination,productMinor,methods}: {fixedPrice?:number;vid:string;destination:string;productMinor:number;methods:{method:string;shippingMinor:number}[]}) {
  const [state,action,pending]=useActionState(createCJDraft,{error:""});
  const [method,setMethod]=useState("");
  const [fixed,setFixed]=useState("");
  const [fee,setFee]=useState("");
  const [margin,setMargin]=useState("");
  let estimate:ReturnType<typeof quoteAtPrice>|null=null;
  const selected=methods.find(m=>m.method===method);
  if(selected && [fixed,fee,margin].every(v=>/^\d+$/.test(v))) {
    try { estimate=quoteAtPrice(fixedPrice,{productMinor,shippingMinor:selected.shippingMinor,fixedExpenseMinor:Number(fixed),variableFeeBps:Number(fee),targetMarginBps:Number(margin)}); } catch {}
  }
  return <form action={action} className="section draft-form">
    <h2>Prepare private product</h2>
    <p>Enter reviewed copy and explicit pricing assumptions. Fixed selection prices must cover the fresh quote and required margin.</p>
    <input type="hidden" name="vid" value={vid}/><input type="hidden" name="destination" value={destination}/>
    <input type="hidden" name="reviewedProduct" value={productMinor}/>
    <input type="hidden" name="reviewedFreight" value={selected?.shippingMinor??""}/>
    <input type="hidden" name="reviewedRetail" value={estimate?.retailMinor??""}/>
    <fieldset disabled={pending}>
      <label>Product name<input name="name" required maxLength={160}/></label>
      <label>Department<select name="collection" required defaultValue=""><option value="">Select department</option>{draftDepartments.map(d=><option key={d.value} value={d.value}>{d.label}</option>)}</select></label>
      <label>Draft headline<input name="headline" required maxLength={160}/></label>
      <label>Reviewed description<textarea name="description" required maxLength={2000} rows={4}/></label>
      <label>Quoted shipping method<select name="method" required value={method} onChange={e=>setMethod(e.target.value)}><option value="">Select method</option>{methods.map(m=><option key={m.method} value={m.method}>{m.method} — USD {(m.shippingMinor/100).toFixed(2)}</option>)}</select></label>
      <label>Additional cost allowance (USD cents)<input type="number" name="fixedExpenseMinor" value={fixed} onChange={e=>setFixed(e.target.value)} min={0} max={10000000} step={1} required/></label>
      <label>Estimated variable fees (basis points)<input type="number" name="variableFeeBps" value={fee} onChange={e=>setFee(e.target.value)} min={0} max={5000} step={1} required/><small>Include payment fees and other percentage costs. 100 basis points = 1%.</small></label>
      <label>Target contribution margin (basis points)<input type="number" name="targetMarginBps" value={margin} onChange={e=>setMargin(e.target.value)} min={1} max={8000} step={1} required/></label>
      {selected&&fixed&&fee&&margin&&!estimate&&<p role="alert">Check costs and margin. The price must cover both.</p>}
      {estimate&&<div role="status"><strong>Indicative retail USD {(estimate.retailMinor/100).toFixed(2)}</strong><p>Estimated contribution USD {(estimate.contributionMinor/100).toFixed(2)} ({(estimate.marginBps/100).toFixed(2)}%). Excludes any costs you did not include and is not realized profit.</p></div>}
      <label><input type="checkbox" name="confirm" value="yes" required/> Create only a private draft for review. This will not buy or publish anything.</label>
    </fieldset>
    {state.error&&<p role="alert">{state.error}</p>}
    <button className="draft-submit" disabled={pending||!estimate}>{pending?"Rechecking supplier and creating draft…":"Create private CJ draft"}</button>
  </form>;
}
