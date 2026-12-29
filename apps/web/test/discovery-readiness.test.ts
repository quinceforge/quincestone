import { describe, expect, it } from "vitest";
import { buildFreeSummary, buildReview, reviewObservations, validateFeed, publicUrl } from "../src/lib/discovery-readiness";
const example = {item_id:"DEMO-1",title:"Synthetic mug",description:"Synthetic example",brand:"Demo brand",seller_name:"Demo seller",url:"https://example.com/item",image_url:"https://example.com/image",price:"18.00 USD",availability:"unknown",target_countries:["US"],store_country:"US"};
describe("discovery readiness",()=>{
  it("distinguishes empty input",()=>expect(validateFeed("").status).toBe("not_assessed"));
  it("checks required format only",()=>expect(validateFeed(JSON.stringify(example)).status).toBe("format_checks_passed"));
  it("rejects missing fields",()=>expect(validateFeed('{"item_id":"x"}').validRows).toBe(0));
  it("flags every duplicate row",()=>expect(validateFeed([example,example].map(x=>JSON.stringify(x)).join("\n")).validRows).toBe(0));
  it("rejects enabled checkout and non-boolean flags",()=>{for(const value of [true,"true",1])expect(validateFeed(JSON.stringify({...example,is_eligible_checkout:value})).status).toBe("invalid")});
  it("rejects unsafe protocols and credentials",()=>{expect(publicUrl("javascript:alert(1)")).toBe(false);expect(publicUrl("https://user:secret@example.com")).toBe(false)});
  it("rejects malformed JSON and placeholder brands",()=>{expect(validateFeed("bad").status).toBe("invalid");expect(validateFeed(JSON.stringify({...example,brand:"unknown"})).status).toBe("invalid")});
  it("bounds input",()=>expect(validateFeed("a".repeat(200001)).status).toBe("invalid"));
  it("does not treat unsupported observations as evidence",()=>expect(reviewObservations({identity:{state:"observed",evidence:""}})[0].state).toBe("not_assessed"));
  it("does not return raw feed or provider authority in submitted review",()=>{const review=buildReview({},validateFeed(JSON.stringify(example)));expect(review.authority).toBe("merchant_supplied_unverified");expect(JSON.stringify(review)).not.toContain("DEMO-1")});
  it("counts every invalid row even when displayed issues are capped",()=>{const result=validateFeed(Array.from({length:120},()=>"bad").join("\n"));expect(result.validRows).toBe(0);expect(result.issues.length).toBe(100)});
});

describe("free readiness summary",()=>{
  it("prioritizes identified gaps and avoids raw evidence and product data",()=>{
    const summary=buildFreeSummary({identity:{state:"observed",evidence:"PRIVATE_EVIDENCE"},products:{state:"missing",evidence:"PRIVATE_PRODUCT_NOTE"}},validateFeed(JSON.stringify(example)));
    expect(summary).toContain("Rows passing local checks: 1 / 1");
    expect(summary.indexOf("Product pages: Fix identified gap")).toBeLessThan(summary.indexOf("Business identity: Verify and retain evidence"));
    expect(summary).not.toContain("PRIVATE_EVIDENCE");
    expect(summary).not.toContain("PRIVATE_PRODUCT_NOTE");
    expect(summary).not.toContain("DEMO-1");
    expect(summary).toContain("no provider approval");
  });
  it("reports local format issues without exposing original records",()=>{
    const summary=buildFreeSummary({},validateFeed('{"item_id":"PRIVATE_SAMPLE"}'));
    expect(summary).toContain("Row 1");
    expect(summary).toContain("Required non-placeholder text.");
    expect(summary).not.toContain("PRIVATE_SAMPLE");
  });
  it("labels an empty check as not assessed",()=>{
    const summary=buildFreeSummary({},validateFeed(""));
    expect(summary).toContain("Catalogue format: not assessed");
    expect(summary).toContain("Inspect and document");
  });
});
