import { expect, it } from "vitest";
import { realDependencies } from "../api/commerce-checkout";

it("creates, reads and expires a synthetic Stripe Checkout Session without charging",async()=>{
  const key=process.env.QS_TEST_STRIPE_KEY,run=process.env.QS_TEST_RUN_ID;
  if (process.env.NODE_ENV!=="test" || process.env.CI || process.env.VERCEL || process.env.VERCEL_ENV ||
      process.env.QS_TEST_MODE!=="synthetic-only" || !key || !/^sk_test_[a-zA-Z0-9]+$/.test(key) ||
      !run || !/^[a-zA-Z0-9_-]{8,64}$/.test(run)) throw Error("Local Stripe sandbox configuration required");
  const stripe=realDependencies({},key);
  const checkout=await stripe.createStripeSession(new URLSearchParams({
    mode:"payment",success_url:"https://example.invalid/success",cancel_url:"https://example.invalid/cancel",
    "metadata[qs_trial]":run,"line_items[0][quantity]":"1","line_items[0][price_data][currency]":"usd",
    "line_items[0][price_data][unit_amount]":"3900","line_items[0][price_data][product_data][name]":"QS synthetic test"
  }),"qs-checkout-test-"+run);
  expect(checkout.id).toMatch(/^cs_test_[a-zA-Z0-9]+$/);
  try {
    const session=await stripe.retrieveStripeSession(checkout.id);
    expect(session.id).toBe(checkout.id);
    expect(session).toMatchObject({livemode:false,payment_status:"unpaid",amount_total:3900,currency:"usd",metadata:{qs_trial:run}});
  } finally {
    const response=await fetch("https://api.stripe.com/v1/checkout/sessions/"+checkout.id+"/expire",{
      method:"POST",headers:{Authorization:"Bearer "+key,"Idempotency-Key":"qs-expire-"+run},redirect:"error",signal:AbortSignal.timeout(15000)});
    const expired=await response.json();
    expect(response.ok && expired.livemode===false && expired.id===checkout.id && expired.status==="expired").toBe(true);
  }
},50000);
