import { describe, expect, it } from "vitest";
import { CJClient, isCJDevEnabled, parseFreight, parseProductList, sandboxOrderBody, usdMinor } from "./cj-commerce";
import { priceRecommendation } from "./cj-pricing";

const development = {QS_CJ_DISCOVERY_ENABLED:"true", VERCEL_ENV:"preview", NEXT_PUBLIC_SUPABASE_URL:"https://izzmxfbgzoiftigzuryg.supabase.co",CJ_API_KEY:"test-only"};
const auth={accessToken:"test-access",accessTokenExpiryDate:"2099-01-01T00:00:00Z"};
const fixture={vid:"variant-1",pid:"product-1",variantSku:"CJ-SKU",variantNameEn:"Fixture",variantSellPrice:12.30,inventories:[{countryCode:"CN",cjInventory:5},{countryCode:"US",cjInventory:99}]};
function harness(data:unknown[]) {
 const calls:{url:URL;options:RequestInit|undefined}[]=[];
 const fake:typeof fetch=async (input,options)=>{
   const url=new URL(String(input)); calls.push({url,options});
   return new Response(JSON.stringify({code:200,result:true,data:data.shift()}),{status:200});
 };
 return {calls,client:new CJClient("test-key",fake,0)};
}
describe("CJ discovery boundary",()=>{
 it("denies production, wrong project, missing credentials and disabled mode",()=>{
  expect(isCJDevEnabled(development)).toBe(true);
  for(const env of [{...development,VERCEL_ENV:"production"},{...development,NEXT_PUBLIC_SUPABASE_URL:"https://djsfgsqsuqcgcriwfaxu.supabase.co"},{...development,SUPABASE_URL:"https://other.supabase.co"},{...development,CJ_API_KEY:""},{...development,QS_CJ_DISCOVERY_ENABLED:"false"}]) expect(isCJDevEnabled(env)).toBe(false);
 });
 it("uses exact minor units and rejects ranges, negative and fractional cents",()=>{
  expect(usdMinor("12.30")).toBe(1230); expect(usdMinor(4.71)).toBe(471); expect(usdMinor("0")).toBe(0);
  expect(usdMinor("8.980")).toBe(898);
  expect(usdMinor("85.100")).toBe(8510);
  for(const v of ["11.941","6.421","1-2","-1","3.001","1e3",null]) expect(()=>usdMinor(v)).toThrow();
 });
 it("preserves margin after rounded fees and refuses invalid assumptions",()=>{
  const p=priceRecommendation({productMinor:1600,shippingMinor:700,fixedExpenseMinor:300,variableFeeBps:500,targetMarginBps:3000});
  expect(p.marginBps).toBeGreaterThanOrEqual(3000);
  expect(p.contributionMinor).toBe(p.retailMinor-2600-p.variableFeeMinor);
  expect(()=>priceRecommendation({productMinor:100,shippingMinor:100,fixedExpenseMinor:0,variableFeeBps:5000,targetMarginBps:5000})).toThrow();
 });
 it("parses provider catalogue shape and rejects duplicate identity",()=>{
  const product={id:"prod-1",nameEn:"Test",sku:"CJ1"};
  expect(parseProductList({content:[{productList:[product]}]})).toEqual([{pid:"prod-1",title:"Test",sku:"CJ1"}]);
  expect(()=>parseProductList({content:[{productList:[product,product]}]})).toThrow();
 });
 it("counts China CJ warehouse stock only and includes freight extras",async()=>{
  const {client,calls}=harness([auth,fixture,[{logisticName:"test",logisticAging:"4-8",logisticPrice:4.71,taxesFee:1,clearanceOperationFee:0.2,totalPostageFee:5.91}]]);
  const v=await client.variant("variant-1"); expect(v.stock).toBe(5);expect(v.productMinor).toBe(1230);
  expect((await client.freight(v.vid,"CN","US"))[0].shippingMinor).toBe(591);
  expect(calls.map(c=>c.url.pathname)).toEqual(["/api2.0/v1/authentication/getAccessToken","/api2.0/v1/product/variant/queryByVid","/api2.0/v1/logistic/freightCalculate"]);
  expect(calls[1].options?.headers).toMatchObject({"CJ-Access-Token":"test-access"});
  expect(()=>parseFreight([{logisticName:"broken",logisticAging:"?",logisticPrice:"unknown"}])).toThrow();
 });
 it("refuses mismatched variant references",async()=>{
  const {client}=harness([auth,fixture]); await expect(client.variant("different")).rejects.toThrow("identity mismatch");
 });
 it("constructs deterministic sandbox-only, unpaid, synthetic order requests without an order transport",()=>{
  const input={vid:"variant-1",origin:"CN",logisticName:"test",runId:"test-run-01"};
  const a=sandboxOrderBody(input), b=sandboxOrderBody(input);
  expect(a.orderNumber).toBe(b.orderNumber); expect(a.isSandbox).toBe(1);expect(a.payType).toBe(3);
  const {client,calls}=harness([]);
  expect("createSandboxOrder" in client).toBe(false); expect(calls).toEqual([]);
 });
 it("does not report HTTP/provider failure as an empty catalogue or expose response text",async()=>{
  const fake:typeof fetch=async()=>new Response(JSON.stringify({code:500,result:false,message:"secret-detail"}),{status:200});
  await expect(new CJClient("test-key",fake,0).search("bag")).rejects.toThrow("CJ request could not be confirmed");
 });
});

it("preserves leading zeroes in US freight requests and rejects invalid ZIPs before authentication",async()=>{
  const {client,calls}=harness([auth,[]]);
  await expect(client.freight("variant-1","CN","US","2108")).rejects.toThrow("Invalid US ZIP");
  expect(calls).toHaveLength(0);
  await client.freight("variant-1","CN","US","02108");
  expect(JSON.parse(String(calls[1].options?.body))).toMatchObject({zip:"02108",endCountryCode:"US"});
});
