"use client";
import {useState} from "react";
import {expenses,netProfit} from "@/lib/order-margin";

const usd=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"});
export function Expenses({cash}:{cash:number}) {
  const [values,set]=useState(()=>expenses.map(()=>""));
  const result=netProfit(cash,values);
  return <details>
    <summary>Calculate profit</summary>
    <p>Collected after refunds {usd.format(cash/100)}. Enter actual net costs in USD, including zeros. These inputs stay in this tab.</p>
    {expenses.map((name,i)=><label key={name}>{name}
      <input value={values[i]} inputMode="decimal" maxLength={11}
        onChange={event=>set(values.map((v,j)=>i===j?event.target.value:v))}/>
    </label>)}
    <p role="status">{result ? "Costs "+usd.format(result.costs/100)+" · Net profit "+usd.format(result.profit/100) : "Complete every cost with up to two decimal places."}</p>
  </details>;
}
