import {it,expect,vi} from "vitest";
import {inspectListing} from "./cj-audit";

const item={pid:"one",variantId:"blue",usdCents:3900};
const variant={pid:"one",vid:"blue",title:"Blue",sku:"sku",stock:1,productMinor:700};
const rate={method:"standard",shippingMinor:800,transit:"7 days",includesListedExtras:true};
function reader(){
  return {variants:vi.fn(async()=>[variant]),variant:vi.fn(async()=>variant),freight:vi.fn(async()=>[rate])};
}
it("lists candidates without choosing a default",async()=>{
  const client=reader();
  expect(await inspectListing(client,{...item,variantId:null},"US")).toMatchObject({status:"BLOCKED",candidates:[{vid:"blue"}]});
  expect(client.variant).not.toHaveBeenCalled();
});
it("rejects duplicate IDs and mismatched details before freight",async()=>{
  const client=reader();
  client.variants.mockResolvedValueOnce([variant,variant]);
  await expect(inspectListing(client,item,"US")).rejects.toThrow("Ambiguous");
  client.variant.mockResolvedValueOnce({...variant,pid:"two"});
  await expect(inspectListing(client,item,"US")).rejects.toThrow("changed");
  expect(client.freight).not.toHaveBeenCalled();
});
it("checks stock, method ambiguity and margin for the requested country",async()=>{
  const client=reader();
  client.variant.mockResolvedValueOnce({...variant,stock:0});
  expect(await inspectListing(client,item,"CA")).toMatchObject({status:"BLOCKED"});
  expect(client.freight).not.toHaveBeenCalled();
  client.freight.mockResolvedValueOnce([rate,rate]).mockResolvedValueOnce([{...rate,shippingMinor:3800}]);
  for(const status of ["BLOCKED","BLOCKED","QUOTED"])
    expect(await inspectListing(client,item,"CA")).toMatchObject({status});
  expect(client.freight).toHaveBeenCalledWith("blue","CN","CA");
});
