// Only the explicitly opted-in Vitest runner imports these transports.
// No production credentials, buyer details, runtime endpoints or arbitrary destinations.
import { sandboxOrderBody, usdMinor } from "../src/lib/cj-commerce";
import { netProfit } from "../src/lib/order-margin";

type Row = Record<string,unknown>;
type Transport = typeof fetch;
function row(value:unknown):Row {
  if (!value || typeof value!=="object" || Array.isArray(value)) throw Error("Missing provider evidence");
  return value as Row;
}
function check(condition:unknown):asserts condition {
  if (!condition) throw Error("Sandbox evidence mismatch");
}
function testOnly() {
  check(process.env.NODE_ENV==="test" && !process.env.VERCEL && process.env.VERCEL_ENV!=="production");
}
async function request(send:Transport,url:string,headers:Record<string,string>,body?:string) {
  testOnly();
  const response=await send(url,{method:body?"POST":"GET",headers,body,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw Error("Sandbox request unconfirmed. Check the provider before retrying.");
  return row(await response.json());
}

export type Trial = {runId:string;vid:string;logisticName:string;retail:number};
export type Notice = "payment"|"shipped"|"delivered"|"return"|"refund";

export function resendSink(key:string,runId:string,send:Transport=fetch) {
  check(/^re_[a-zA-Z0-9_-]+$/.test(key) && /^[a-zA-Z0-9_-]{8,64}$/.test(runId));
  return async (event:Notice)=>{
    check(["payment","shipped","delivered","return","refund"].includes(event));
    const response=await request(send,"https://api.resend.com/emails",{
      Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"qs-test-"+runId+"-"+event
    },JSON.stringify({from:"Quincestone Test <onboarding@resend.dev>",to:["delivered@resend.dev"],
      subject:"Quincestone test order · "+event,text:"Sandbox order update: "+event+". No action is required."}));
    check(typeof response.id==="string" && !!response.id);
  };
}

export async function cjSandbox(input:Trial,token:string,notify:(event:Notice)=>Promise<void>,send:Transport=fetch) {
  check(!!token.trim() && Number.isSafeInteger(input.retail) && input.retail>0);
  const body=sandboxOrderBody({...input,origin:"CN"});
  const orderNumber=body.orderNumber;
  const trackNumber="QS"+orderNumber.slice(-24);
  let last=0;
  async function call(path:string,data?:Row) {
    const wait=last+1100-Date.now();
    if(send===fetch && wait>0) await new Promise(resolve=>setTimeout(resolve,wait));
    last=Date.now();
    const res=await request(send,"https://developers.cjdropshipping.com/api2.0/v1/shopping/"+path,
      {"CJ-Access-Token":token,"Content-Type":"application/json"},data?JSON.stringify(data):undefined);
    check(res.code===200 && res.result===true);
    return res.data;
  }
  const result=row(await call("order/createOrderV2",body));
  const id=result.orderId;
  check(typeof id==="string" && /^SD[A-Za-z0-9]{6,60}$/.test(id) && result.orderNumber===orderNumber && result.logisticsMiss!==true);
  async function detail() {
    const d=row(await call("order/getOrderDetail?orderId="+id));
    check(d.orderId===id && d.orderNum===orderNumber && d.isSandbox===1 && d.currency==="USD" &&
      d.shippingCountryCode==="US" && d.logisticName===body.logisticName && Array.isArray(d.productList) &&
      d.productList.length===1 && row(d.productList[0]).vid===body.products[0].vid && row(d.productList[0]).quantity===1);
    return d;
  }
  const initial=await detail();
  const goods=usdMinor(initial.productAmount), freight=usdMinor(initial.postageAmount), landed=usdMinor(initial.orderAmount);
  check(["CREATED","UNPAID"].includes(String(initial.orderStatus)) && goods>0 && landed>=goods+freight && landed<input.retail);
  // There is deliberately no normal order payment endpoint here.
  check(await call("sandbox/simulatePay",{orderId:id})===true);
  const status=async (targetStatus:number)=>check(await call("sandbox/updateStatus",{orderId:id,targetStatus})===true);
  await status(400);
  check(await call("sandbox/updateTrackNumber",{orderId:id,trackNumber})===true);
  await status(500);
  const shipped=await detail();
  check(shipped.trackNumber===trackNumber && shipped.orderStatus==="SHIPPED");
  await notify("shipped");
  await status(600);
  const delivered=await detail();
  check(delivered.trackNumber===trackNumber && ["DELIVERED","COMPLETED"].includes(String(delivered.orderStatus)) &&
    usdMinor(delivered.orderAmount)===landed && usdMinor(delivered.productAmount)===goods && usdMinor(delivered.postageAmount)===freight);
  await notify("delivered");
  return {goods,freight,landed,trackNumber};
}

export async function stripeTrial(key:string,runId:string,amount:number,send:Transport=fetch) {
  check(/^sk_test_[A-Za-z0-9]+$/.test(key) && /^[a-zA-Z0-9_-]{8,64}$/.test(runId) &&
    Number.isSafeInteger(amount) && amount>=50 && amount<=100000);
  async function stripe(path:string,values:Record<string,string>) {
    return request(send,"https://api.stripe.com/v1/"+path,{
      Authorization:"Bearer "+key,"Content-Type":"application/x-www-form-urlencoded",
      "Idempotency-Key":"qs-sandbox-"+runId+"-"+path
    },new URLSearchParams(values).toString());
  }
  const payment=await stripe("payment_intents",{amount:String(amount),currency:"usd","payment_method_types[]":"card",
    payment_method:"pm_card_visa",confirm:"true","expand[]":"latest_charge.balance_transaction","metadata[qs_trial]":runId});
  const id=payment.id;
  check(typeof id==="string" && /^pi_[a-zA-Z0-9]+$/.test(id) && payment.livemode===false && payment.status==="succeeded" &&
    payment.amount_received===amount && payment.currency==="usd" && row(payment.metadata).qs_trial===runId);
  const charge=row(payment.latest_charge);
  check(charge.payment_intent===id && charge.livemode===false && charge.paid===true && charge.amount===amount);
  function fee(entry:unknown,source:unknown,total:number) {
    const b=row(entry);
    check(typeof source==="string" && b.source===source && b.currency==="usd" && b.amount===total &&
      typeof b.fee==="number" && Number.isSafeInteger(b.fee) && b.net===total-b.fee);
    return b.fee;
  }
  const paymentFee=fee(charge.balance_transaction,charge.id,amount);
  check(paymentFee>=0);
  return {paymentFee, async refund() {
    // The only refundable ID is the verified synthetic payment made above.
    const r=await stripe("refunds",{payment_intent:id,amount:String(amount),"expand[]":"balance_transaction"});
    check(r.status==="succeeded" && r.payment_intent===id && r.charge===charge.id && r.amount===amount && r.currency==="usd");
    return fee(r.balance_transaction,r.id,-amount);
  }};
}

export function sandboxProfit(cash:number,costs:{goods:number;freight:number;landed:number},fees:number) {
  const cents=[costs.goods,costs.freight,fees,costs.landed-costs.goods-costs.freight,0,0];
  check(cents.every(n=>Number.isSafeInteger(n) && n>=0));
  const result=netProfit(cash,cents.map(n=>(n/100).toFixed(2)));
  check(result);
  return result;
}
