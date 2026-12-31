import {expect,it} from "vitest";
import {paidOrder,shipmentSteps,returnSteps,shipmentPatch,type DispatchOrder,type Shipment} from "./dispatch";

const payment={provider:"stripe",provider_checkout_session_id:"cs_test",verified:true,status:"succeeded",amount:3000,currency:"USD"};
const supplier={is_selected:true,supplier_sku:"test",currency:"USD",quoted_unit_cost:300,commerce_suppliers:{status:"approved"}};
const line={sku:"test",currency:"USD",quantity:2,unit_price_amount:1500,line_total_amount:3000,
  commerce_variants:{sku:"test",commerce_supplier_products:[supplier]}};
const order:DispatchOrder={id:"o",order_number:42,updated_at:"v",paid_at:"t",customer_id:null,status:"fulfillment_required",currency:"USD",
  total_amount:3000,subtotal_amount:3000,shipping_address:{name:"Buyer",line1:"Test",city:"Test",country:"US",postal_code:"10001"},
  commerce_payments:[payment],commerce_order_items:[line],commerce_refunds:[]};
const shipment:Shipment={id:"s",order_id:"o",updated_at:"v",source:"supplier",status:"reviewing",human_approved_by:null,carrier:null,tracking_number:null,delivered_at:null};

it("holds missing, ambiguous, mismatched or reversed payments",()=>{
  expect(paidOrder(order)).toBe(true);
  for(const payments of [[],[payment,payment],[{...payment,amount:1}],[{...payment,verified:false}],[{...payment,status:"pending"}],[{...payment,provider_checkout_session_id:null}]])
    expect(paidOrder({...order,commerce_payments:payments})).toBe(false);
  expect(paidOrder({...order,commerce_refunds:[{status:"pending"}]})).toBe(false);
});
it("requires delivery evidence and human approval before shipment",()=>{
  expect(shipmentSteps(order,shipment)).toEqual(["approved"]);
  expect(shipmentSteps({...order,shipping_address:{}},shipment)).toEqual([]);
  expect(shipmentSteps({...order,commerce_order_items:[{...line,commerce_variants:null}]},shipment)).toEqual([]);
  expect(shipmentSteps(order,{...shipment,status:"approved"})).toEqual([]);
  expect(shipmentSteps(order,{...shipment,status:"approved",human_approved_by:"admin"})).toEqual(["shipped"]);
  expect(shipmentSteps(order,{...shipment,order_id:"other"})).toEqual([]);
  expect(()=>shipmentPatch("shipped","admin","Carrier","https://example.org","now")).toThrow();
  expect(shipmentPatch("shipped","admin","Carrier","AB-123","now")).toMatchObject({tracking_number:"AB-123",tracking_url:null});
});
it("limits returns to the delivered order and stops before monetary action",()=>{
  const claim={id:"case",order_id:"o",updated_at:"v",reason:"Wrong item",customer_id:null,status:"requested"};
  const delivered={...shipment,status:"delivered",delivered_at:"t"};
  expect(returnSteps(order,shipment,claim)).toEqual([]);
  expect(returnSteps(order,delivered,claim)).toEqual(["reviewing"]);
  expect(returnSteps(order,delivered,{...claim,customer_id:"other"})).toEqual([]);
  expect(returnSteps(order,delivered,{...claim,status:"received"})).toEqual(["refund_pending"]);
  expect(returnSteps(order,delivered,{...claim,status:"refund_pending"})).toEqual([]);
});

it("fails closed on broken relationship rows and nonnumeric evidence",()=>{
  expect(paidOrder({...order,commerce_payments:null} as unknown as DispatchOrder)).toBe(false);
  expect(paidOrder({...order,commerce_refunds:null} as unknown as DispatchOrder)).toBe(false);
  expect(shipmentSteps({...order,commerce_order_items:[{...line,quantity:2.5,unit_price_amount:1200}]},shipment)).toEqual([]);
  expect(shipmentSteps({...order,commerce_order_items:[{...line,commerce_variants:{sku:line.sku,commerce_supplier_products:[]}}]},shipment)).toEqual([]);
  expect(()=>shipmentPatch("shipped","admin","..","-----","t")).toThrow();
});
