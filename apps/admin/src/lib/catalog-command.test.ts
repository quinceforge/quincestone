import {describe,expect,it} from "vitest";
import {parseCatalogCommand} from "./catalog-command";
const base={id:"b2000000-0000-4000-8000-000000000001",version:"2026-12-06T08:00:00Z"};
const form=(fields:Record<string,string>)=>{const data=new FormData();for(const [k,v] of Object.entries({...base,...fields}))data.set(k,v);return data;};
describe("catalog commands",()=>{
  it("validates content and preserves version",()=>expect(parseCatalogCommand(form({action:"content",name:"Draft",headline:"Headline",description:"Description"}))).toMatchObject({name:"commerce_edit_product_draft",args:{expected_version:base.version},admin:false}));
  it("creates a private variant using integer minor units",()=>expect(parseCatalogCommand(form({action:"variant",variant:"",sku:"SKU-1",currency:"NGN",price:"10000",active:"yes"}))).toMatchObject({args:{target_price:10000,target_active:true,target_variant:null}}));
  it.each(["","0","-10","1.50","2147483648","1e3"])("rejects invalid active price %s",price=>expect(()=>parseCatalogCommand(form({action:"variant",variant:"",sku:"SKU-1",currency:"NGN",price,active:"yes"}))).toThrow());
  it("requires evidence for review",()=>expect(()=>parseCatalogCommand(form({action:"review",gate:"final_decision",pass:"yes",evidence:"short"}))).toThrow());
  it("rejects arbitrary review gate",()=>expect(()=>parseCatalogCommand(form({action:"review",gate:"publication_state",pass:"yes",evidence:"Evidence reference 123"}))).toThrow());
  it("requires admin for review",()=>expect(parseCatalogCommand(form({action:"review",gate:"final_decision",pass:"yes",evidence:"Evidence reference 123"})).admin).toBe(true));
  it("rejects a missing publication confirmation",()=>expect(()=>parseCatalogCommand(form({action:"publish",confirm:"no"}))).toThrow());
  it("requires admin and exact reviewed version for publishing",()=>expect(parseCatalogCommand(form({action:"publish",confirm:"yes"}))).toMatchObject({name:"commerce_publish_reviewed_product",admin:true,args:{expected_version:base.version}}));
});
