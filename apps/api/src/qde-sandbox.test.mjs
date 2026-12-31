import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {checkoutSandbox,reconcileSandbox,verifySignature} from "./qde-sandbox.mjs";
const id="90000000-0000-4000-8000-000000000021";
const env={QS_QDE_SANDBOX_ENABLED:"true",QS_QDE_SANDBOX_SUPABASE_URL:"https://izzmxfbgzoiftigzuryg.supabase.co",QS_QDE_SANDBOX_PUBLISHABLE_KEY:"fixture",QS_QDE_SANDBOX_SERVICE_ROLE_KEY:"fixture-service",QS_QDE_SANDBOX_STRIPE_KEY:"rk_"+"test_fixture",QS_QDE_SANDBOX_WEBHOOK_SECRET:"fixture-signing",QS_QDE_SANDBOX_RETURN_URL:"https://dev.example.invalid/account/deals/shared"};
const json=x=>new Response(JSON.stringify(x),{status:200});
const input={authorization:"Bearer user.fixture.token",payload:{invoice_id:id}};
test("default off, live key and wrong database are rejected before outbound calls",async()=>{
  const no=()=>{throw Error("unexpected fetch");};
  for(const e of [{...env,QS_QDE_SANDBOX_ENABLED:"false"},{...env,QS_QDE_SANDBOX_STRIPE_KEY:"rk_"+"live_fixture"},{...env,QS_QDE_SANDBOX_SUPABASE_URL:"https://djsfgsqsuqcgcriwfaxu.supabase.co"}])assert.equal((await checkoutSandbox(input,e,no)).status,503);
  assert.equal((await checkoutSandbox({...input,payload:{invoice_id:id,amount:1}},env,no)).status,400);
});
test("denied caller never reaches Stripe",async()=>{
 let calls=0;
 const r=await checkoutSandbox(input,env,async()=>{calls++;return new Response("",{status:403});});
 assert.equal(r.status,403);assert.equal(calls,1);
});
test("server amount, stable idempotency and confirmed binding",async()=>{
 let calls=0;
 const fetcher=async(url,opts)=>{
  calls++;
  if(url.endsWith("qs_begin_sandbox_checkout")){assert.equal(opts.headers.authorization,input.authorization);return json({id,amount_minor:5000,currency:"USD",session_id:null});}
  if(url==="https://api.stripe.com/v1/checkout/sessions"){
   assert.equal(opts.headers["idempotency-key"],"qs-qde-sandbox-v1-"+id);
   assert.equal(opts.body.get("line_items[0][price_data][unit_amount]"),"5000");
   assert.equal(opts.body.get("metadata[sandbox_invoice_id]"),id);
   assert.equal(opts.body.has("payment_method_types"),false);
   return json({id:"cs_test_fixture",livemode:false,object:"checkout.session",mode:"payment",status:"open",client_reference_id:id,metadata:{qs_flow:"qde_sandbox_v1",sandbox_invoice_id:id},amount_total:5000,currency:"usd",url:"https://checkout.stripe.com/c/pay/cs_test_fixture"});
  }
  assert.ok(url.endsWith("qs_bind_sandbox_checkout"));assert.deepEqual(JSON.parse(opts.body),{p_invoice_id:id,p_session_id:"cs_test_fixture"});return json(id);
 };
 const r=await checkoutSandbox(input,env,fetcher);assert.equal(r.status,200);assert.equal(r.body.sandbox,true);assert.equal(calls,3);
});
test("provider identity mismatch or bind failure cannot return a checkout URL",async()=>{
 let calls=0;
 const r=await checkoutSandbox(input,env,async(url)=>{
   calls++;if(url.endsWith("qs_begin_sandbox_checkout"))return json({id,amount_minor:5000,currency:"USD",session_id:null});
   return json({id:"cs_test_fixture",livemode:true});
 });
 assert.equal(r.status,503);assert.equal(calls,2);assert.equal(r.body.checkout_url,undefined);
});
function signed(event,offset=0){
 const payload=Buffer.from(JSON.stringify(event));const t=Math.floor(Date.now()/1000)+offset;
 const hash=createHmac("sha256",env.QS_QDE_SANDBOX_WEBHOOK_SECRET).update(t+".").update(payload).digest("hex");
 return {payload,signature:"t="+t+",v1="+hash};
}
test("raw signature and timestamp gate reject tampered, expired and live events",async()=>{
 const no=()=>{throw Error("unexpected fetch");};
 const event={livemode:false,type:"checkout.session.completed",data:{object:{metadata:{qs_flow:"qde_sandbox_v1"}}}};
 const signedEvent=signed(event);
 assert.equal(verifySignature(signedEvent.payload,signedEvent.signature,env.QS_QDE_SANDBOX_WEBHOOK_SECRET),true);
 assert.equal((await reconcileSandbox({...signedEvent,payload:Buffer.from("tampered")},env,no)).status,400);
 assert.equal((await reconcileSandbox(signed(event,-400),env,no)).status,400);
 assert.equal((await reconcileSandbox(signed({...event,livemode:true}),env,no)).status,400);
 const r=await reconcileSandbox(signedEvent,env,async(url,opts)=>{assert.ok(url.endsWith("qs_reconcile_sandbox_checkout"));assert.deepEqual(JSON.parse(opts.body),{p_event:event});return json({received:true,state:"processed"});});
 assert.equal(r.status,200);
});
