import { createClient } from "@/lib/supabase/server";
import { resolveCommerceCustomer } from "./customer";
import type { AccountDataResult } from "./types";

export interface AccountReturnRow { id: string; order_id: string; status: string; reason: string; created_at: string; updated_at: string }

export async function listReturns(): Promise<AccountDataResult<AccountReturnRow[]>> {
  const customer = await resolveCommerceCustomer();
  if (!customer.data) return { data: null, error: customer.error };
  const supabase = await createClient();
  const result = await supabase.from("commerce_returns").select("id,order_id,status,reason,created_at,updated_at").eq("customer_id", customer.data.id).order("created_at", { ascending: false });
  return result.error ? { data: null, error: "Returns could not be loaded." } : { data: result.data as AccountReturnRow[], error: null };
}

// The database derives the customer from the session and enforces ownership,
// shipped state and returnable quantities; this passes only the request.
export async function requestReturn(orderId: string, items: Array<{ order_item_id: string; quantity: number }>, reason: string, requestKey: string): Promise<AccountDataResult<string>> {
  const supabase = await createClient();
  const result = await supabase.rpc("commerce_request_return", { target_order: orderId, target_items: items, target_reason: reason, target_request_key: requestKey });
  if (result.error) return { data: null, error: result.error.code === "22023" ? "This return cannot be requested. Check the items and quantities, or contact support." : "The return request could not be recorded." };
  return { data: result.data as string, error: null };
}
