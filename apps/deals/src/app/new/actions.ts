"use server";
import { minorUnits } from "@/lib/amount";

import { redirect } from "next/navigation";
import { rpc } from "@/lib/supabase/http";

export type SaveDealState={error?:string};

function text(form:FormData,key:string){const value=form.get(key);return typeof value==="string"?value.trim():"";}

export async function saveDealDraft(_previous:SaveDealState,form:FormData):Promise<SaveDealState>{
  const title=text(form,"title");
  if(!title)return {error:"Add a deal title before saving to Quincestone."};
  const amount = minorUnits(text(form,"value"));
  if (amount === undefined) return {error:"Enter a non-negative amount with up to two decimal places."};
  if (!["USD","NGN","GBP","EUR"].includes(text(form,"currency") || "USD")) return {error:"Select a supported currency."};
  const expires=text(form,"expires");
  try{
    const dealId=await rpc<string>("create_deal_draft",{
      p_title:title,
      p_counterparty_name:text(form,"buyer")||null,
      p_currency:text(form,"currency")||"USD",
      p_value_minor:amount,
      p_scope:text(form,"scope")||null,
      p_commercial_terms:text(form,"terms")||null,
      p_expires_at:expires?`${expires}T23:59:59Z`:null,
    });
    redirect(`/deals/${dealId}`);
  }catch(error){
    if(error instanceof Error&&error.message==="NEXT_REDIRECT")throw error;
    return {error:"Could not save the draft. Check your sign-in and reopen your portfolio before retrying."};
  }
}
