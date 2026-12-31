type Supplier = { is_selected:boolean; supplier_sku:string|null; currency:string; quoted_unit_cost:number|null; commerce_suppliers:{status:string}|null };
type Line = { sku:string; quantity:number; line_total_amount:number; unit_price_amount:number; currency:string;
  commerce_variants:{ sku:string; commerce_supplier_products:Supplier[] }|null };
type Payment = { provider:string; provider_checkout_session_id:string|null; verified:boolean; status:string; currency:string; amount:number };
export type DispatchOrder = {
  id:string; order_number:number; updated_at:string; paid_at:string|null; customer_id:string|null;
  currency:string; total_amount:number; subtotal_amount:number; status:string; shipping_address:Record<string,unknown>;
  commerce_order_items:Line[]; commerce_payments:Payment[]; commerce_refunds:{status:string}[];
};
export type Work = { id:string; order_id:string; status:string; updated_at:string };
export type Shipment = Work & { source:string; human_approved_by:string|null; tracking_number:string|null; carrier:string|null; delivered_at:string|null };
export type Claim = Work & { customer_id:string|null; reason:string };

export function paidOrder(order:DispatchOrder) {
  if (!Array.isArray(order?.commerce_payments) || !Array.isArray(order.commerce_refunds) ||
      !Array.isArray(order.commerce_order_items) || !Number.isSafeInteger(order.total_amount)) return false;
  const [p]=order.commerce_payments;
  return !!order.paid_at && order.total_amount>0 && order.currency==="USD" &&
    ["fulfillment_required","fulfilled","delivered"].includes(order.status) &&
    order.commerce_payments.length===1 && p?.provider==="stripe" && !!p.provider_checkout_session_id &&
    p.verified===true && p.status==="succeeded" && p.currency===order.currency && p.amount===order.total_amount &&
    order.commerce_refunds.every(r=>["failed","cancelled"].includes(r?.status));
}
export function selectedSupplier(line:Line) {
  const suppliers=line?.commerce_variants?.commerce_supplier_products;
  if (!Array.isArray(suppliers)) return null;
  const selected=suppliers.filter(s=>s?.is_selected===true);
  if (selected?.length!==1 || line.sku!==line.commerce_variants?.sku) return null;
  const [s]=selected;
  return s.commerce_suppliers?.status==="approved" && s.currency==="USD" &&
    Number.isSafeInteger(s.quoted_unit_cost) && s.quoted_unit_cost && s.quoted_unit_cost>0 && typeof s.supplier_sku==="string" && s.supplier_sku.trim() ? s.supplier_sku : null;
}
export function addressLines(order:DispatchOrder) {
  const a=order.shipping_address;
  if (!a || !["name","line1","city","postal_code","country"].every(key=>typeof a[key]==="string" && String(a[key]).trim()) ||
      !/^[A-Z]{2}$/.test(String(a.country))) return [];
  return [a.name,a.line1,a.line2,a.city,a.state,a.postal_code,a.country].filter((v):v is string=>typeof v==="string" && !!v);
}
export function shipmentSteps(o:DispatchOrder,s:Shipment) {
  if (!paidOrder(o) || s.order_id!==o.id || s.source!=="supplier" || o.status!=="fulfillment_required") return [];
  if (s.status==="required") return ["reviewing"];
  if (!addressLines(o).length || !o.commerce_order_items.length ||
      !o.commerce_order_items.every(l=>Number.isSafeInteger(l?.quantity) && Number.isSafeInteger(l.unit_price_amount) && l.quantity>0 && l.unit_price_amount>0 && l.quantity*l.unit_price_amount===l.line_total_amount &&
        l.currency===o.currency && selectedSupplier(l)) ||
      o.commerce_order_items.reduce((sum,l)=>sum+l.line_total_amount,0)!==o.subtotal_amount) return [];
  if (s.status==="reviewing") return ["approved"];
  if (!s.human_approved_by) return [];
  if (["approved","ordered","processing"].includes(s.status)) return ["shipped"];
  return s.status==="shipped" && s.tracking_number && s.carrier ? ["delivered"] : [];
}
export function returnSteps(o:DispatchOrder,s:Shipment,c:Claim) {
  if (o.customer_id!==null || !paidOrder(o) || c.order_id!==o.id || c.customer_id!==o.customer_id || s.order_id!==o.id ||
      s.status!=="delivered" || !s.delivered_at) return [];
  switch(c.status) {
    case "requested":return ["reviewing"];
    case "reviewing":return ["approved","rejected"];
    case "approved":return ["in_transit","received"];
    case "in_transit":return ["received"];
    case "received":return ["refund_pending"];
    default:return [];
  }
}
export function shipmentPatch(next:string,actor:string,carrier:string,tracking:string,now:string) {
  if (!actor.trim() || !now.trim()) throw Error("Missing update evidence");
  if (next==="reviewing") return {status:next};
  if (next==="approved") return {status:next,human_approved_by:actor};
  if (next==="delivered") return {status:next,delivered_at:now};
  if (next!=="shipped" || !/[\p{L}]/u.test(carrier) || !/[A-Za-z0-9]/.test(tracking) || !/^[\p{L}0-9 .&()-]{2,64}$/u.test(carrier) || !/^[A-Za-z0-9-]{5,80}$/.test(tracking)) throw Error("Invalid tracking details");
  return {status:next,carrier,tracking_number:tracking,tracking_url:null,shipped_at:now};
}
