import "server-only";
import { createCommerceAuthorityClient } from "@/lib/commerce";
import { requirePlatformRole } from "@/lib/platform-authority";
import { paidOrder, type Claim, type DispatchOrder, type Shipment } from "@/lib/dispatch";

export async function loadWork(number:string) {
  const {user}=await requirePlatformRole("admin");
  if (!/^[1-9]\d{0,14}$/.test(number)) return null;
  const db=createCommerceAuthorityClient();
  const result=await db.from("commerce_orders").select(`
    id,order_number,paid_at,updated_at,customer_id,status,shipping_address,total_amount,subtotal_amount,currency,
    commerce_payments(provider,verified,status,currency,amount,provider_checkout_session_id),
    commerce_refunds(status),
    commerce_order_items(sku,quantity,unit_price_amount,line_total_amount,currency,
      commerce_variants(sku,commerce_supplier_products(is_selected,supplier_sku,currency,quoted_unit_cost,commerce_suppliers(status))))
  `).eq("order_number",number).maybeSingle();
  const order=result.data as unknown as DispatchOrder|null;
  if (result.error || !order || !paidOrder(order)) return null;
  const [shipment,claims]=await Promise.all([
    db.from("commerce_fulfillments").select("id,order_id,status,updated_at,source,human_approved_by,tracking_number,carrier,delivered_at").eq("order_id",order.id).single(),
    db.from("commerce_returns").select("id,order_id,status,updated_at,customer_id,reason").eq("order_id",order.id)
  ]);
  if (shipment.error || claims.error) return null;
  return {db,actor:user.id,order,shipment:shipment.data as Shipment,claims:claims.data as Claim[]};
}
