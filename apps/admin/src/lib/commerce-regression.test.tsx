import {vi,expect,it} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {CJDraftForm} from "@/app/commerce/sourcing/draft-form";
import {orderMargin,settledCash} from "@/lib/order-margin";
import {parseProductList,parseFreight,usdMinor} from "@/lib/cj-commerce";
import {shipmentPatch} from "@/lib/dispatch";
vi.mock("@/app/commerce/sourcing/actions",()=>({createCJDraft:vi.fn()}));
it("starts with no accepted shipping quote and a disabled submission",()=>{
 const html=renderToStaticMarkup(<CJDraftForm fixedPrice={3900} vid="v" destination="US" productMinor={800} methods={[{method:"Tracked",shippingMinor:900}]}/>);
 expect(html).toContain("Tracked");
 expect(html).toContain('name="reviewedFreight" value=""');
 expect(html).toMatch(/<button[^>]+disabled/);
 expect(html.match(/<input[^>]*name="confirm"[^>]*>/)?.[0]).toContain("required");
});
it("does not report earnings on a payment currency mismatch",()=>{
 const rec={status:"delivered",order_number:42,total_amount:500,subtotal_amount:500,discount_amount:0,commerce_payments:[{amount:500,currency:"EUR",verified:true,provider:"stripe",status:"succeeded"}],commerce_refunds:[],commerce_order_items:[{currency:"USD",quantity:1,line_total_amount:500,commerce_variants:{commerce_supplier_products:[{is_selected:true,currency:"USD",quoted_unit_cost:100}]}}]};
 expect(orderMargin(rec)).toBeNull();
 expect(settledCash(rec)).toBeNull();
});
it("rejects malformed supplier rows and negative freight",()=>{
 for(const input of [null,{}, {content:[{productList:[null]}]}, {content:[{productList:[{id:"",nameEn:"X"}]}]}])expect(()=>parseProductList(input)).toThrow();
 expect(()=>parseFreight([{logisticName:"Test",logisticPrice:"-0.01",logisticAging:"2"}])).toThrow();
 for(const value of [-1,"0.005","1e2"])expect(()=>usdMinor(value)).toThrow();
});
it("requires valid tracking and carrier facts",()=>{
 for(const [carrier,tracking] of [["","ABC123"],["test",""],["https://test.invalid","ABC123"],["test","123"]]){
   expect(()=>shipmentPatch("shipped","actor",carrier,tracking,"t")).toThrow();
 }
});
