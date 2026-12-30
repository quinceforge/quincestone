import {expect,it,vi} from "vitest";
import {cjSandbox,resendSink,stripeTrial,sandboxProfit,type Notice} from "./provider-sandbox";
import {returnSteps,shipmentPatch,type DispatchOrder,type Shipment} from "../src/lib/dispatch";
import {sandboxOrderBody} from "../src/lib/cj-commerce";

const trial={runId:"test-run-238",vid:"test-variant",logisticName:"test-method",retail:3900};
const body=sandboxOrderBody({...trial,origin:"CN"});
const orderId="SD12345678";
const detail={orderId,orderNum:body.orderNumber,isSandbox:1,currency:"USD",productList:body.products,shippingCountryCode:"US",
  logisticName:trial.logisticName,productAmount:"10.12",postageAmount:"3.45",orderAmount:"14.00",orderStatus:"CREATED"};
const trackNumber="QS"+body.orderNumber.slice(-24);
const created={orderId,orderNumber:body.orderNumber};
function cjTransport(data:unknown[]){
  const calls:string[]=[];
  const send:typeof fetch=async(url,init)=>{
    const path=new URL(String(url));
    expect(path.origin).toBe("https://developers.cjdropshipping.com");
    expect(init?.redirect).toBe("error");
    calls.push(path.pathname.split("/").pop()!);
    if(calls.length===1) expect(JSON.parse(String(init?.body))).toEqual(body);
    if(path.pathname.endsWith("updateTrackNumber"))expect(JSON.parse(String(init?.body))).toEqual({orderId,trackNumber});
    return Response.json({code:200,result:true,data:data.shift()});
  };
  return {calls,send};
}
const charge={id:"ch_test",payment_intent:"pi_test",paid:true,amount:3900,livemode:false,
  balance_transaction:{amount:3900,source:"ch_test",currency:"usd",fee:143,net:3757}};
const payment={id:"pi_test",metadata:{qs_trial:trial.runId},currency:"usd",amount_received:3900,status:"succeeded",livemode:false,latest_charge:charge};
const refund={id:"re_test",payment_intent:"pi_test",charge:"ch_test",status:"succeeded",amount:3900,currency:"usd",
  balance_transaction:{amount:-3900,net:-3900,fee:0,currency:"usd",source:"re_test"}};
it("reconciles simulated supplier delivery, shipment notices, full return, Stripe refund and cost evidence",async()=>{
  const messages:Notice[]=[];
  const notify=resendSink("re_test",trial.runId,async(url,init)=>{
    expect(String(url)).toBe("https://api.resend.com/emails");
    const email=JSON.parse(String(init?.body));
    expect(email.to).toEqual(["delivered@resend.dev"]);
    const event=email.subject.split(" · ")[1];
    expect(new Headers(init?.headers).get("Idempotency-Key")).toBe("qs-test-"+trial.runId+"-"+event);
    messages.push(event);
    return Response.json({id:"test-id"});
  });
  const stripe=await stripeTrial("sk_test_example",trial.runId,trial.retail,async(url,init)=>{
    const path=new URL(String(url));
    const params=new URLSearchParams(String(init?.body));
    expect(path.origin).toBe("https://api.stripe.com");
    expect(params.get("amount")).toBe("3900");
    if(path.pathname==="/v1/refunds"){
      expect(params.get("payment_intent")).toBe(payment.id);
      return Response.json(refund);
    }
    expect(params.get("payment_method")).toBe("pm_card_visa");
    return Response.json(payment);
  });
  await notify("payment");
  const cj=cjTransport([created,detail,true,true,true,true,{...detail,trackNumber,orderStatus:"SHIPPED"},true,{...detail,trackNumber,orderStatus:"DELIVERED"}]);
  const costs=await cjSandbox(trial,"fixture",notify,cj.send);
  expect(cj.calls).toEqual(["createOrderV2","getOrderDetail","simulatePay","updateStatus","updateTrackNumber","updateStatus","getOrderDetail","updateStatus","getOrderDetail"]);
  expect(sandboxProfit(3900,costs,stripe.paymentFee)).toEqual({costs:1543,profit:2357});
  const shipment:Shipment={id:"s",order_id:"test",updated_at:"v",source:"supplier",human_approved_by:"admin",carrier:"CJ",
    tracking_number:costs.trackNumber,delivered_at:"t",status:"delivered"};
  expect(shipmentPatch("shipped","admin","CJ",costs.trackNumber,"t")).toMatchObject({tracking_number:trackNumber});
  const order:DispatchOrder={id:"test",order_number:1,updated_at:"v",customer_id:null,paid_at:"t",currency:"USD",status:"delivered",
    total_amount:3900,subtotal_amount:3900,shipping_address:{},commerce_order_items:[],commerce_refunds:[],
    commerce_payments:[{verified:true,provider:"stripe",status:"succeeded",amount:3900,currency:"USD",provider_checkout_session_id:"cs_test_fixture"}]};
  const claim={id:"c",order_id:"test",customer_id:null,updated_at:"v",reason:"Wrong item",status:"requested"};
  await notify("return");
  for(const next of ["reviewing","approved","received","refund_pending"]){
    expect(returnSteps(order,shipment,claim)).toContain(next);
    claim.status=next;
  }
  const fee=await stripe.refund();
  await notify("refund");
  expect(sandboxProfit(0,costs,stripe.paymentFee+fee).profit).toBe(-1543);
  expect(messages).toEqual(["payment","shipped","delivered","return","refund"]);
});
it.each([{isSandbox:0},{orderId:"other"},{orderNum:"other"},{productList:[]},{currency:"EUR"},{orderAmount:"40.00"}])("stops before payment on inconsistent CJ evidence %j",async override=>{
  const cj=cjTransport([created,{...detail,...override}]);
  await expect(cjSandbox(trial,"fixture",vi.fn(),cj.send)).rejects.toThrow();
  expect(cj.calls).toEqual(["createOrderV2","getOrderDetail"]);
});
it("rejects a mismatched tracking number before notification",async()=>{
  const notify=vi.fn();
  const cj=cjTransport([created,detail,true,true,true,true,{...detail,orderStatus:"SHIPPED",trackNumber:"other"}]);
  await expect(cjSandbox(trial,"fixture",notify,cj.send)).rejects.toThrow();
  expect(notify).not.toHaveBeenCalled();
});
it("blocks live secrets and live responses",async()=>{
  const send=vi.fn();
  await expect(stripeTrial("sk_live_invalid",trial.runId,3900,send)).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
  await expect(stripeTrial("sk_test_example",trial.runId,3900,async()=>Response.json({...payment,livemode:true}))).rejects.toThrow();
});
it("never treats a pending refund as settlement",async()=>{
  const client=await stripeTrial("sk_test_example",trial.runId,3900,async url=>
    Response.json(String(url).endsWith("refunds")?{...refund,status:"pending"}:payment));
  await expect(client.refund()).rejects.toThrow();
});
it("refuses non-transactional notice values before sending",async()=>{
  const send=vi.fn();
  const notify=resendSink("re_test",trial.runId,send);
  await expect(notify("other" as Notice)).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
});
