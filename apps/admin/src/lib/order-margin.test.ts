import {it,expect} from "vitest";
import {orderMargin,settledCash,netProfit} from "./order-margin";
const quote={currency:"USD",is_selected:true,quoted_unit_cost:500};
const line={quantity:2,line_total_amount:3000,currency:"USD",commerce_variants:{commerce_supplier_products:[quote]}};
const payment={amount:2800,verified:true,status:"succeeded",currency:"USD",provider:"stripe"};
const order={status:"delivered",order_number:1,subtotal_amount:3000,total_amount:2800,discount_amount:200,commerce_order_items:[line],
  commerce_payments:[payment],commerce_refunds:[{amount:400,status:"succeeded",currency:"USD"}]};
it("deducts refunds, discounts and per-unit supplier quotes",()=>{
  expect(orderMargin(order)).toEqual({sales:2400,cost:1000,margin:1400});
});
it("withholds estimates when evidence is ambiguous",()=>{
  expect(orderMargin({...order,commerce_payments:[payment,payment]})).toBeNull();
  expect(orderMargin({...order,commerce_payments:[{...payment,verified:false}]})).toBeNull();
  expect(orderMargin({...order,commerce_order_items:[{...line,commerce_variants:null}]})).toBeNull();
  expect(orderMargin({...order,commerce_refunds:[{...order.commerce_refunds[0],status:"pending"}]})).toBeNull();
});
it("works in integer cents and reports losses without guessing missing costs",()=>{
  expect(settledCash(order)).toBe(2400);
  expect(settledCash({...order,commerce_refunds:[{...order.commerce_refunds[0],amount:2900}]})).toBeNull();
  expect(netProfit(2400,["20","3.40","1.01","0","0","0"])).toEqual({costs:2441,profit:-41});
  for(const bad of ["","1.001","-1","1e3"]) expect(netProfit(2400,[bad,"0","0","0","0","0"])).toBeNull();
});

it("rejects malformed or conflicting settlement evidence before calculating margins",()=>{
  expect(orderMargin({...order,commerce_payments:[payment,{...payment,verified:false}]})).toBeNull();
  expect(orderMargin({...order,commerce_order_items:[{...line,quantity:0}]})).toBeNull();
  expect(orderMargin({...order,commerce_refunds:[{...order.commerce_refunds[0],amount:-1}]})).toBeNull();
  expect(orderMargin({...order,discount_amount:3001})).toBeNull();
});
it.each(["cancelled","pending_payment","refunded","unknown"])("excludes conflicting order state %s",status=>{
  expect(settledCash({...order,status})).toBeNull();
});
