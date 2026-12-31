import { Expenses } from "./expenses";
import { requirePlatformRole } from "@/lib/platform-authority";
import { createCommerceAuthorityClient } from "@/lib/commerce";
import { settledCash, orderMargin, type MarginOrder } from "@/lib/order-margin";

export const dynamic="force-dynamic";
const usd = (amount:number) => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(amount/100);

export default async function Margins() {
  await requirePlatformRole("operator");
  const {data,error}=await createCommerceAuthorityClient().from("commerce_orders")
    .select(`status,order_number,subtotal_amount,discount_amount,total_amount,
      commerce_payments(provider,verified,status,amount,currency),commerce_refunds(status,currency,amount),
      commerce_order_items(quantity,line_total_amount,currency,
        commerce_variants(commerce_supplier_products(is_selected,quoted_unit_cost,currency)))`)
    .eq("currency","USD").not("paid_at","is",null).order("paid_at",{ascending:false}).limit(100);
  return <main className="main"><div className="content"><h1>Estimated product margins</h1>
    <p>Latest 100 paid USD orders. Sales deduct discounts and all confirmed refunds. Current supplier quotes exclude freight, fees and overhead. Actual profit may differ.</p>
    {error ? <p role="alert">Order evidence unavailable.</p> : !data.length ? <p>No paid orders found.</p> :
      <table><thead><tr><th>Order</th><th>Sales</th><th>Quoted cost</th><th>Margin</th><th>Reconciled costs</th></tr></thead>
        <tbody>{(data as unknown as MarginOrder[]).map(order=>{
          const cash=settledCash(order);
          const result=cash===null?null:orderMargin(order);
          return <tr key={order.order_number}><th>#{order.order_number}</th>{result ?
            <><td>{usd(result.sales)}</td><td>{usd(result.cost)}</td><td>{usd(result.margin)}</td></> :
            <td colSpan={3}>Review payment, refund or supplier evidence</td>}<td>{cash===null?"Settlement needs review":<Expenses cash={cash}/>}</td></tr>;
        })}</tbody></table>}
  </div></main>;
}
