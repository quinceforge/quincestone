type Quote = { is_selected:boolean; quoted_unit_cost:number|null; currency:string };
type Line = { quantity:number; line_total_amount:number; currency:string;
  commerce_variants:{commerce_supplier_products:Quote[]}|null };
type Payment = {provider:string; verified:boolean; status:string; amount:number; currency:string};
type Refund = {amount:number; status:string; currency:string};
export type MarginOrder = {
  status:string; order_number:number; subtotal_amount:number; discount_amount:number; total_amount:number;
  commerce_order_items:Line[]; commerce_payments:Payment[]; commerce_refunds:Refund[];
};

export function orderMargin(order:MarginOrder) {
  const cash=settledCash(order);
  if (cash===null || !Array.isArray(order.commerce_order_items) || !order.commerce_order_items.length ||
      !Number.isSafeInteger(order.discount_amount) || order.discount_amount<0 || order.discount_amount>order.subtotal_amount) return null;
  let cost=0, gross=0;
  for (const line of order.commerce_order_items) {
    const rows=line?.commerce_variants?.commerce_supplier_products;
    if (!Array.isArray(rows) || !Number.isSafeInteger(line.quantity) || line.quantity<1 ||
        !Number.isSafeInteger(line.line_total_amount) || line.line_total_amount<=0 || line.currency!=="USD") return null;
    const quotes=rows.filter(q=>q?.is_selected===true);
    const unit=quotes[0]?.quoted_unit_cost;
    if (quotes.length!==1 || quotes[0].currency!=="USD" || !unit || !Number.isSafeInteger(unit) || unit<1) return null;
    cost+=unit*line.quantity;
    gross+=line.line_total_amount;
  }
  if (!Number.isSafeInteger(cost) || !Number.isSafeInteger(gross) || gross!==order.subtotal_amount) return null;
  const sales=gross-order.discount_amount-(order.total_amount-cash);
  return {sales,cost,margin:sales-cost};
}

// Cash received less confirmed refunds. Tax remitted net of tax credits
// belongs in the reconciled expense inputs, alongside actual shipping costs.
export function settledCash(order:MarginOrder) {
  if (!["paid","fulfillment_required","fulfilled","delivered","returned","refunded"].includes(order?.status) ||
      !Array.isArray(order?.commerce_payments) || !Array.isArray(order.commerce_refunds)) return null;
  const [p]=order.commerce_payments;
  if (order.commerce_payments.length!==1 || p?.verified!==true || p.provider!=="stripe" || p.currency!=="USD" ||
      !Number.isSafeInteger(p.amount) || p.amount<=0 || p.amount!==order.total_amount ||
      !["succeeded","partially_refunded","refunded"].includes(p.status)) return null;
  let refunded=0;
  for (const refund of order.commerce_refunds) {
    if (!refund) return null;
    if (["cancelled","failed"].includes(refund.status)) continue;
    if (refund.status!=="succeeded" || refund.currency!=="USD" || !Number.isSafeInteger(refund.amount) || refund.amount<=0) return null;
    refunded+=refund.amount;
  }
  if ((order.status==="refunded" && refunded!==p.amount) || refunded>p.amount || (p.status==="refunded" && refunded!==p.amount) ||
      (p.status==="partially_refunded" && (!refunded || refunded===p.amount))) return null;
  return p.amount-refunded;
}

export const expenses=["Goods","Freight and duties","Payment fees","Tax remitted","Return costs","Allocated overhead"];
// Cash and output are USD cents. Every expense is an explicit decimal USD
// input in the order shown above. Unknown expenses never default to zero.
export function netProfit(cash:number,values:string[]) {
  if (!Number.isSafeInteger(cash) || cash<0 || values.length!==expenses.length ||
      values.some(v=>!/^\d{1,8}(?:\.\d{1,2})?$/.test(v))) return null;
  const costs=values.reduce((sum,v)=>{
    const [whole,part=""]=v.split(".");
    return sum+Number(whole)*100+Number(part.padEnd(2,"0"));
  },0);
  return {costs,profit:cash-costs};
}
