import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { matchesReceipt, receiptName, receiptToken } from "../../api/receipt";

export async function readReceipt(reference: string) {
  if (!/^[1-9]\d{0,14}$/.test(reference)) return null;
  const token = (await cookies()).get(receiptName(Number(reference)))?.value;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token || !/^[a-f0-9]{64}$/.test(token) || !url || !key) return null;
  const db = createClient(url,key,{auth:{persistSession:false, autoRefreshToken:false},
    global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}});
  const {data:order,error} = await db.from("commerce_orders")
    .select("id,checkout_attempt_id,created_at,paid_at,status,total_amount,currency,customer_id,commerce_payments(id,provider,provider_checkout_session_id,amount,currency,verified,status)")
    .eq("order_number",reference).maybeSingle();
  if (error || !order?.checkout_attempt_id || order.customer_id!==null || !Array.isArray(order.commerce_payments) || order.commerce_payments.length!==1) return null;
  const payment=order.commerce_payments[0];
  if (payment?.provider!=="stripe" || !payment.provider_checkout_session_id ||
      !matchesReceipt(token,receiptToken(order.id,order.checkout_attempt_id,payment.id,payment.provider_checkout_session_id),order.created_at) ||
      !order.paid_at || payment.verified!==true || !Number.isSafeInteger(order.total_amount) || order.total_amount<=0 || payment.amount!==order.total_amount || payment.currency!==order.currency ||
      !["succeeded","partially_refunded","refunded"].includes(payment.status)) return null;
  const [shipment,claim] = await Promise.all([
    db.from("commerce_fulfillments").select("status,carrier,tracking_number,delivered_at").eq("order_id",order.id).maybeSingle(),
    db.from("commerce_returns").select("status").eq("order_id",order.id).is("customer_id",null).order("created_at",{ascending:false}).limit(1).maybeSingle()
  ]);
  if (shipment.error || claim.error) return null;
  const delivered = shipment.data?.status==="delivered" && !!shipment.data.delivered_at;
  return {db, order, payment:payment.status, shipment:shipment.data, claim:claim.data,
    eligible: delivered && payment.status==="succeeded" && !claim.data &&
      ["fulfillment_required","fulfilled","delivered"].includes(order.status)};
}
