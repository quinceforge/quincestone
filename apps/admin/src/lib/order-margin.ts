type Quote = { is_selected:boolean; quoted_unit_cost:number|null; currency:string };
type Line = { quantity:number; line_total_amount:number; currency:string;
  commerce_variants:{commerce_supplier_products:Quote[]}|null };
type Payment = {provider:string; verified:boolean; status:string; amount:number; currency:string};
type Refund = {amount:number; status:string; currency:string};
export type MarginOrder = {
  order_number:number; subtotal_amount:number; discount_amount:number; total_amount:number;
  commerce_order_items:Line[]; commerce_payments:Payment[]; commerce_refunds:Refund[];
};

export function orderMargin(order:MarginOrder) {
  const paid = order.commerce_payments.filter(p=>p.verified && p.provider==="stripe" &&
    ["succeeded","partially_refunded","refunded"].includes(p.status));
  if (paid.length!==1 || paid[0].currency!=="USD" || paid[0].amount!==order.total_amount ||
      !order.commerce_order_items.length) return null;
  let cost=0, gross=0, refunds=0;
  for (const line of order.commerce_order_items) {
    const quotes=line.commerce_variants?.commerce_supplier_products.filter(q=>q.is_selected);
    if (line.currency!=="USD" || !quotes || quotes.length!==1 || quotes[0].currency!=="USD" ||
        !quotes[0].quoted_unit_cost || quotes[0].quoted_unit_cost<0) return null;
    cost+=quotes[0].quoted_unit_cost*line.quantity;
    gross+=line.line_total_amount;
  }
  for (const refund of order.commerce_refunds) {
    if (refund.status==="failed" || refund.status==="cancelled") continue;
    if (refund.status!=="succeeded" || refund.currency!=="USD") return null;
    refunds+=refund.amount;
  }
  if (!Number.isSafeInteger(cost) || gross!==order.subtotal_amount || refunds>order.total_amount ||
      (paid[0].status==="refunded" && refunds!==order.total_amount) ||
      (paid[0].status==="partially_refunded" && !refunds)) return null;
  const sales=gross-order.discount_amount-refunds;
  return {sales,cost,margin:sales-cost};
}

// Cash received less confirmed refunds. Tax remitted net of tax credits
// belongs in the reconciled expense inputs, alongside actual shipping costs.
export function settledCash(order:MarginOrder) {
  const [p]=order.commerce_payments;
  if (order.commerce_payments.length!==1 || !p.verified || p.provider!=="stripe" || p.currency!=="USD" ||
      !Number.isSafeInteger(p.amount) || p.amount<=0 || p.amount!==order.total_amount ||
      !["succeeded","partially_refunded","refunded"].includes(p.status)) return null;
  let refunded=0;
  for (const refund of order.commerce_refunds) {
    if (["cancelled","failed"].includes(refund.status)) continue;
    if (refund.status!=="succeeded" || refund.currency!=="USD" || !Number.isSafeInteger(refund.amount) || refund.amount<=0) return null;
    refunded+=refund.amount;
  }
  if (refunded>p.amount || (p.status==="refunded" && refunded!==p.amount) ||
      (p.status==="partially_refunded" && (!refunded || refunded===p.amount))) return null;
  return p.amount-refunded;
}

export const expenses=["Goods","Freight and duties","Payment fees","Tax remitted","Return costs","Allocated overhead"];
export function netProfit(cash:number,values:string[]) {
  if (!Number.isSafeInteger(cash) || cash<0 || values.length!==expenses.length ||
      values.some(v=>!/^\d{1,8}(?:\.\d{1,2})?$/.test(v))) return null;
  const costs=values.reduce((sum,v)=>{
    const [whole,part=""]=v.split(".");
    return sum+Number(whole)*100+Number(part.padEnd(2,"0"));
  },0);
  return {costs,profit:cash-costs};
}
