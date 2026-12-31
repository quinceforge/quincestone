import { createHmac, timingSafeEqual } from "node:crypto";

const DEV="https://izzmxfbgzoiftigzuryg.supabase.co";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SESSION=/^cs_test_[A-Za-z0-9_]+$/;
const TYPES=new Set(["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired"]);
const result=(status,body)=>({status,body});
function settings(env){
  if(env.QS_QDE_SANDBOX_ENABLED!=="true" || env.QS_QDE_SANDBOX_SUPABASE_URL!==DEV ||
     !env.QS_QDE_SANDBOX_PUBLISHABLE_KEY || !env.QS_QDE_SANDBOX_SERVICE_ROLE_KEY ||
     !env.QS_QDE_SANDBOX_STRIPE_KEY?.startsWith("rk_"+"test_") || !env.QS_QDE_SANDBOX_WEBHOOK_SECRET) throw Error("configuration");
  const target=new URL(env.QS_QDE_SANDBOX_RETURN_URL);
  if(target.protocol!=="https:"||target.username||target.password||target.search||target.hash||target.hostname==="app.quincestone.com")throw Error("return configuration");
  return {base:DEV,publishable:env.QS_QDE_SANDBOX_PUBLISHABLE_KEY,service:env.QS_QDE_SANDBOX_SERVICE_ROLE_KEY,key:env.QS_QDE_SANDBOX_STRIPE_KEY,webhook:env.QS_QDE_SANDBOX_WEBHOOK_SECRET,returnUrl:target.href};
}
async function rpc(cfg,name,args,token,fetcher){
  const response=await fetcher(cfg.base+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:token?cfg.publishable:cfg.service,authorization:"Bearer "+(token??cfg.service),"content-type":"application/json"},body:JSON.stringify(args),redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw Error("rpc failed");
  return response.json();
}
async function stripeSession(cfg,invoice,fetcher){
  const existing=invoice.session_id;
  if(existing!==null&&!SESSION.test(existing))throw Error("invalid session binding");
  const body=new URLSearchParams({
    mode:"payment", success_url:cfg.returnUrl, cancel_url:cfg.returnUrl,
    client_reference_id:invoice.id, "metadata[qs_flow]":"qde_sandbox_v1",
    "metadata[sandbox_invoice_id]":invoice.id,
    "payment_intent_data[metadata][qs_flow]":"qde_sandbox_v1",
    "payment_intent_data[metadata][sandbox_invoice_id]":invoice.id,
    "line_items[0][price_data][currency]":"usd","line_items[0][price_data][unit_amount]":String(invoice.amount_minor),
    "line_items[0][price_data][product_data][name]":"Quincestone sandbox invoice",
    "line_items[0][quantity]":"1", integration_identifier:"quincestone-qde-sandbox-psjvckrm"
  });
  const headers={authorization:"Bearer "+cfg.key,"stripe-version":"2026-12-16.endive"};
  const response=await fetcher("https://api.stripe.com/v1/checkout/sessions"+(existing?"/"+existing:""),existing?
    {headers,redirect:"error",signal:AbortSignal.timeout(10000)}:
    {method:"POST",headers:{...headers,"content-type":"application/x-www-form-urlencoded","idempotency-key":"qs-qde-sandbox-v1-"+invoice.id},body,redirect:"error",signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error("checkout unavailable");
  const session=await response.json();
  if(!SESSION.test(session.id)||session.livemode!==false||session.object!=="checkout.session"||session.mode!=="payment"||
     session.client_reference_id!==invoice.id||session.metadata?.qs_flow!=="qde_sandbox_v1"||
     session.metadata?.sandbox_invoice_id!==invoice.id||session.amount_total!==invoice.amount_minor||
     session.currency!=="usd"||(existing&&session.id!==existing))throw Error("provider identity mismatch");
  if(session.status!=="open"||typeof session.url!=="string")throw Error("checkout not open");
  const url=new URL(session.url);
  if(url.protocol!=="https:"||url.hostname!=="checkout.stripe.com"||url.username||url.password||url.port)throw Error("bad checkout URL");
  return {id:session.id,url:url.href};
}
export async function checkoutSandbox({authorization,payload},env=process.env,fetcher=fetch){
  let cfg;try{cfg=settings(env);}catch{return result(503,{error:"sandbox_unavailable"});}
  if(typeof authorization!=="string"||!/^Bearer [A-Za-z0-9._-]+$/.test(authorization)||authorization.length>8192)return result(401,{error:"authentication_required"});
  const id=payload?.invoice_id;
  if(typeof id!=="string"||!UUID.test(id)||Object.keys(payload).length!==1)return result(400,{error:"invalid_invoice"});
  let invoice;
  try{invoice=await rpc(cfg,"qs_begin_sandbox_checkout",{p_invoice_id:id},authorization.slice(7),fetcher);}
  catch{return result(403,{error:"invoice_unavailable"});}
  if(!invoice||invoice.id!==id||invoice.currency!=="USD"||!Number.isSafeInteger(invoice.amount_minor)||invoice.amount_minor<1||invoice.amount_minor>99999999)return result(502,{error:"invalid_invoice_contract"});
  try{
    const session=await stripeSession(cfg,invoice,fetcher);
    const bound=await rpc(cfg,"qs_bind_sandbox_checkout",{p_invoice_id:id,p_session_id:session.id},null,fetcher);
    if(bound!==id)throw Error("unconfirmed binding");
    return result(200,{checkout_url:session.url,sandbox:true});
  }catch{return result(503,{error:"checkout_not_confirmed"});}
}
export function verifySignature(payload,header,secret,now=Date.now()){
  if(!Buffer.isBuffer(payload)||typeof header!=="string"||header.length>4096)return false;
  const parts=header.split(",").map(x=>x.trim());
  const timestamps=parts.filter(x=>x.startsWith("t="));
  if(timestamps.length!==1)return false;
  const t=timestamps[0].slice(2);
  if(!/^\d{1,12}$/.test(t)||Math.abs(Math.floor(now/1000)-Number(t))>300)return false;
  const expected=createHmac("sha256",secret).update(t+".").update(payload).digest();
  return parts.filter(x=>/^v1=[a-f0-9]{64}$/i.test(x)).some(x=>timingSafeEqual(Buffer.from(x.slice(3),"hex"),expected));
}
export async function reconcileSandbox({payload,signature},env=process.env,fetcher=fetch){
  let cfg;try{cfg=settings(env);}catch{return result(503,{error:"sandbox_unavailable"});}
  if(!verifySignature(payload,signature,cfg.webhook))return result(400,{error:"invalid_signature"});
  let event;try{event=JSON.parse(payload.toString("utf8"));}catch{return result(400,{error:"invalid_event"});}
  if(event?.livemode!==false)return result(400,{error:"live_events_forbidden"});
  if(!TYPES.has(event.type)||event.data?.object?.metadata?.qs_flow!=="qde_sandbox_v1")return result(200,{received:true,ignored:true});
  try{
    const data=await rpc(cfg,"qs_reconcile_sandbox_checkout",{p_event:event},null,fetcher);
    if(data?.received!==true||!["processed","review","ignored"].includes(data.state))throw Error("unconfirmed");
    return result(200,{received:true,state:data.state,duplicate:data.duplicate===true});
  }catch{return result(503,{error:"reconciliation_not_confirmed"});}
}
export async function readBody(req,limit=131072){
  const chunks=[];let size=0;
  for await(const chunk of req){const b=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);size+=b.length;if(size>limit)throw Error("body too large");chunks.push(b);}
  return Buffer.concat(chunks);
}
export function send(res,{status,body}){
  res.statusCode=status;res.setHeader("content-type","application/json; charset=utf-8");res.setHeader("cache-control","no-store");res.setHeader("x-content-type-options","nosniff");return res.end(JSON.stringify(body));
}
