import { describe, expect, it } from "vitest";
import { parseProductDraft } from "./product-draft";

function draft(overrides: Record<string,string> = {}) {
  const form = new FormData();
  for (const [k,v] of Object.entries({slug:"test-product",name:"Test",collection:"drive",description:"Synthetic test",headline:"Test headline",sku:"",currency:"",price:"",...overrides})) form.set(k,v);
  return form;
}

describe("private product authoring input", () => {
  it("creates a draft without a variant", () => {
    expect(parseProductDraft(draft())).toMatchObject({target_sku:null,target_currency:null,target_price_amount:null});
  });
  it("preserves integer minor units and known legacy department mapping", () => {
    expect(parseProductDraft(draft({collection:"companion",sku:"ABC-1",currency:"NGN",price:"17990000"}))).toMatchObject({target_collection:"pet",target_sku:"ABC-1",target_price_amount:17990000});
  });
  it.each(["drive","home","pet","travel","work"])("accepts canonical %s", collection => { expect(parseProductDraft(draft({collection})).target_collection).toBe(collection); });
  it.each(["0","-5","12.34","1e5","2147483648","Infinity"])("rejects invalid minor units %s", price => {
    expect(() => parseProductDraft(draft({sku:"A",currency:"USD",price}))).toThrow();
  });
  it.each<Record<string,string>>([{collection:"unknown"},{slug:"a//b"},{slug:"Upper"},{name:" "},{description:""},{headline:""},{sku:"bad sku",currency:"USD"},{sku:"A",currency:"XXX"},{currency:"USD"},{price:"100"}])("rejects invalid fields %j", values => {
    expect(() => parseProductDraft(draft(values))).toThrow();
  });
});
