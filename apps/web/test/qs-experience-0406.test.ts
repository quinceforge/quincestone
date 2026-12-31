// @vitest-environment node
import {describe,expect,it,vi} from "vitest";
import rootPayment from "../../../api/payment-status";
import rootIntake from "../../../api/public-intake";
import rootCheckout from "../../../api/create-checkout";
import rootCommerce from "../../../api/commerce-checkout";
import rootWebhook from "../../../api/commerce-webhook";
import payment,{handlePaymentStatus} from "../api/payment-status";
import intake from "../api/public-intake";
import checkout from "../api/create-checkout";

const id="cs_test_1234567890";
const env={QUINCESTONE_PAYMENT_STATUS_ENABLED:"true",QUINCESTONE_PAYMENT_STATUS_MODE:"test",STRIPE_SECRET_KEY:"sk_test_fixture"};
const request={method:"GET",query:{session_id:id}};
const response=(data:unknown,status=200)=>({ok:status===200,status,json:async()=>data});
const valid={id,livemode:false,status:"complete",payment_status:"paid",customer:"private-fixture",mode:"payment",client_reference_id:"review",metadata:{owner:"private",assessment_reference:"review"},line_items:{has_more:false,data:[{price:{id:"price_1U3dgMDkiDyuKOPPBLvnH3jh"},quantity:1}]}};

describe("QS-EXPERIENCE-040.6 Corporate root runtime boundary",()=>{
  it("resolves root API adapters to their canonical implementations",()=>{
    expect(rootPayment).toBe(payment);
    expect(rootIntake).toBe(intake);
    expect(rootCheckout).toBe(checkout);
  });
  it.each([rootCommerce,rootWebhook])("does not create orders or acknowledge legacy commercial events",handler=>{
    const fetch=vi.fn();vi.stubGlobal("fetch",fetch);
    const json=vi.fn(),status=vi.fn(()=>({json})),setHeader=vi.fn();
    try {handler({method:"POST",body:{fixture:true}},{setHeader,status});expect(status).toHaveBeenCalledWith(503);expect(fetch).not.toHaveBeenCalled();}
    finally{vi.unstubAllGlobals();}
  });
  it.each([{}, {...env,QUINCESTONE_PAYMENT_STATUS_ENABLED:"false"},{...env,QUINCESTONE_PAYMENT_STATUS_MODE:"live"},{...env,STRIPE_SECRET_KEY:"sk_live_fixture"}])("fails closed before network access with absent or mismatched configuration",async(config)=>{
    const network=vi.fn();expect((await handlePaymentStatus(request,config,network)).status).toBe(503);expect(network).not.toHaveBeenCalled();
  });
  it.each([{session_id:"cs_live_1234567890"},{session_id:"invalid"},{session_id:["cs_test_1234567890"]}])("rejects invalid or mixed-mode session ID %p",async({session_id})=>{
    const network=vi.fn();expect((await handlePaymentStatus({method:"GET",query:{session_id}},env,network)).status).toBe(400);expect(network).not.toHaveBeenCalled();
  });
  it("rejects non-GET methods without a provider call",async()=>{
    const network=vi.fn();expect((await handlePaymentStatus({...request,method:"POST"},env,network)).status).toBe(405);expect(network).not.toHaveBeenCalled();
  });
  it("returns minimal matching provider status, not customer or entitlement information",async()=>{
    const network=vi.fn().mockResolvedValue(response(valid));
    expect(await handlePaymentStatus(request,env,network)).toEqual({status:200,body:{state:"paid",paid:true}});
    expect(network).toHaveBeenCalledTimes(1);
  });
  it.each([null,{}, {...valid,id:"cs_test_0987654321"},{...valid,livemode:true},{...valid,status:"expired"},{...valid,payment_status:"unknown"},{...valid,status:["complete"]}])("rejects malformed or mismatched upstream response",async(data)=>{
    const network=vi.fn().mockResolvedValue(response(data));expect((await handlePaymentStatus(request,env,network)).status).toBe(502);
  });
  it("never treats no-payment-required as paid",async()=>{
    const network=vi.fn().mockResolvedValue(response({...valid,payment_status:"no_payment_required"}));
    expect(await handlePaymentStatus(request,env,network)).toEqual({status:200,body:{state:"processing",paid:false}});
  });
  it("fails generically on a provider error without leaking its response",async()=>{
    const network=vi.fn().mockResolvedValue(response({error:"private provider error"},403));
    expect(await handlePaymentStatus(request,env,network)).toEqual({status:502,body:{error:"Payment status could not be verified."}});
  });
});
