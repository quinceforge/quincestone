// This entry is deliberately excluded from ordinary Vitest discovery.
// The separate provider command must opt in, and cannot use deployment secrets.
import { expect, it } from "vitest";
import { cjSandbox, resendSink, sandboxProfit, stripeTrial, type Notice } from "./provider-sandbox";
import { CJClient } from "../src/lib/cj-commerce";
import { quoteRetail } from "../src/lib/cj-fixed";
import selection from "@quincestone/config/cj-selection.json";

function required(name:string) {
  const value=process.env["QS_TEST_"+name]?.trim();
  if (!value) throw Error("Missing sandbox configuration: QS_TEST_"+name);
  return value;
}

it("verifies a single private selection in provider sandboxes",async()=>{
  if (process.env.VERCEL || process.env.VERCEL_ENV || process.env.CI ||
      process.env.NODE_ENV!=="test" || required("MODE")!=="synthetic-only") throw Error("Local sandbox only");
  const runId=required("RUN_ID"),vid=required("CJ_VID"),logisticName=required("CJ_METHOD");
  const token=required("CJ_ACCESS_TOKEN"),key=required("STRIPE_KEY");
  const send=resendSink(required("RESEND_KEY"),runId);
  const client=new CJClient(required("CJ_KEY"));
  const variant=await client.variant(vid);
  const listing=selection.find(item=>item.pid===variant.pid);
  if (!listing || listing.variantId!==variant.vid || listing.candidateSku!==variant.sku ||
      !variant.stock || variant.stock<1) throw Error("Unverified selection or stock");
  const methods=(await client.freight(vid,"CN","US")).filter(m=>m.method===logisticName);
  if (methods.length!==1) throw Error("Unverified freight");
  const {retailMinor:retail}=quoteRetail(variant.pid,{
    productMinor:variant.productMinor,shippingMinor:methods[0].shippingMinor,
    fixedExpenseMinor:30,variableFeeBps:290,targetMarginBps:1000
  });
  expect(retail).toBe(listing.usdCents);
  const events:Notice[]=[];
  const notify=async(event:Notice)=>{await send(event);events.push(event);};
  const payment=await stripeTrial(key,runId,retail);
  await notify("payment");
  const costs=await cjSandbox({runId,vid,logisticName,retail},token,notify);
  expect(costs.goods).toBe(variant.productMinor);
  expect(costs.landed-costs.goods).toBe(methods[0].shippingMinor);
  const sale=sandboxProfit(retail,costs,payment.paymentFee);
  expect(sale.profit).toBeGreaterThanOrEqual(0);
  await notify("return");
  const reversal=await payment.refund();
  await notify("refund");
  const returned=sandboxProfit(0,costs,payment.paymentFee+reversal);
  expect(returned.profit).toBe(-returned.costs);
  expect(events).toEqual(["payment","shipped","delivered","return","refund"]);
},90000);
