import alternatives from "./cj-alternatives.json";
import { expect, it } from "vitest";
import selection from "@quincestone/config/cj-selection.json";
import { quoteRetail } from "./cj-fixed";

it("retains fifteen distinct private CJ sources and fixed prices", () => {
  expect(selection).toHaveLength(15);
  expect(new Set(selection.map(row => row.pid)).size).toBe(15);
  for (const row of selection) {
    expect(new URL(row.url).hostname).toBe("cjdropshipping.com");
    expect(row.url.endsWith("-p-"+row.pid+".html")).toBe(true);
    expect(row.status).toBe("private_review");
    const costs = {productMinor:500, shippingMinor:200, fixedExpenseMinor:30, variableFeeBps:300, targetMarginBps:1000};
    const quote = quoteRetail(row.pid, costs);
    expect(quote.retailMinor).toBe(row.usdCents);
    expect(quote.contributionMinor).toBe(row.usdCents-730-Math.ceil(row.usdCents*.03));
    expect(() => quoteRetail(row.pid,{...costs,shippingMinor:row.usdCents})).toThrow(/margin/);
  }
});

it("binds the six lids to one set without granting media or freight approval",()=>{
  expect(selection.filter(row=>row.pid==="1642738075405537280")).toMatchObject([{
    candidateSku:"CJCF1723695-1Set",variantId:"1642738075476840448",usdCents:1600,
    mediaRights:"unverified",verifiedDestinations:[],status:"private_review"
  }]);
});

it("keeps private audit candidates unique and separate from release evidence",()=>{
  const ids=selection.map(x=>x.variantId).filter(Boolean);
  expect(new Set(ids).size).toBe(ids.length);
  expect(new Set(selection.map(x=>x.candidateSku)).size).toBe(selection.length);
  for (const row of selection) {
    expect(row.candidateSku).toBeTruthy();
    expect(row.mediaRights).toBe("unverified");
    expect(row.verifiedDestinations).toEqual([]);
    if ("candidateOption" in row) expect(row.variantId).toMatch(/^\d+$/);
  }
});

it("keeps alternate offers distinct, private and subject to the same pricing floor",()=>{
  const rows=[...selection,...alternatives];
  expect(new Set(rows.map(row=>row.pid)).size).toBe(rows.length);
  for(const alt of alternatives){
    expect(selection.some(row=>row.pid===alt.alternativeTo)).toBe(true);
    expect(alt).toMatchObject({mediaRights:"unverified",verifiedDestinations:[],status:"private_review"});
    expect(new URL(alt.url).hostname).toBe("cjdropshipping.com");
    expect(alt.url.endsWith("-p-"+alt.pid+".html")).toBe(true);
    const costs={productMinor:400,shippingMinor:200,fixedExpenseMinor:30,variableFeeBps:290,targetMarginBps:1000};
    expect(quoteRetail(alt.pid,costs).retailMinor).toBe(alt.usdCents);
    expect(()=>quoteRetail(alt.pid,{...costs,shippingMinor:alt.usdCents})).toThrow(/margin/);
  }
});

it("holds the proposed luggage price above the cost floor up to the freight limit",()=>{
  const costs={productMinor:8510,shippingMinor:2694,fixedExpenseMinor:30,variableFeeBps:290,targetMarginBps:1000};
  expect(quoteRetail("1875427525810483202",costs).retailMinor).toBe(12900);
  expect(()=>quoteRetail("1875427525810483202",{...costs,shippingMinor:2695})).toThrow(/margin/);
});
