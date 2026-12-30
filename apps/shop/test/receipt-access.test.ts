import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {receiptToken} from "../api/receipt";
import {readReceipt} from "../src/lib/receipt";
const {cookie,from}=vi.hoisted(()=>({cookie:vi.fn(),from:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("next/headers",()=>({cookies:async()=>({get:cookie})}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>({from})}));

const payment={id:"p",provider:"stripe",provider_checkout_session_id:"s",amount:900,currency:"USD",verified:true,status:"succeeded"};
const order={id:"o",checkout_attempt_id:"a",created_at:new Date().toISOString(),paid_at:"t",customer_id:null,
  status:"fulfillment_required",total_amount:900,currency:"USD",commerce_payments:[payment]};
function result(data:unknown){
  return {select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),is:vi.fn().mockReturnThis(),
    order:vi.fn().mockReturnThis(),limit:vi.fn().mockReturnThis(),maybeSingle:async()=>({data,error:null})};
}
beforeEach(()=>{
  vi.stubEnv("SUPABASE_URL","https://test.invalid");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","test-only");
  cookie.mockReturnValue({value:receiptToken("o","a","p","s")});
});
afterEach(()=>{vi.unstubAllEnvs();vi.resetAllMocks();});

it("never reads orders for a bare reference or malformed cookie",async()=>{
  cookie.mockReturnValue(undefined);
  expect(await readReceipt("42")).toBeNull();
  cookie.mockReturnValue({value:"cs_redirect"});
  expect(await readReceipt("42")).toBeNull();
  expect(from).not.toHaveBeenCalled();
});
it("does not read tracking or return details for unverified or mismatched records",async()=>{
  for(const row of [{...order,customer_id:"linked"},{...order,paid_at:null},{...order,id:"other"},{...order,total_amount:800},
      {...order,commerce_payments:[payment,payment]},{...order,commerce_payments:[{...payment,verified:false}]}]){
    from.mockReturnValueOnce(result(row));
    expect(await readReceipt("42")).toBeNull();
  }
  expect(from.mock.calls.every(([name])=>name==="commerce_orders")).toBe(true);
});
it("limits return intake to delivered orders without a prior case",async()=>{
  for(const [status,claim,eligible] of [["shipped",null,false],["delivered",null,true],["delivered",{status:"requested"},false]] as const){
    const claims=result(claim);
    from.mockReturnValueOnce(result(order)).mockReturnValueOnce(result({status,delivered_at:status==="delivered"?"t":null})).mockReturnValueOnce(claims);
    expect((await readReceipt("42"))?.eligible).toBe(eligible);
    expect(claims.is).toHaveBeenCalledWith("customer_id",null);
    expect(cookie).toHaveBeenCalledWith("__Host-qs-order-42");
  }
});
