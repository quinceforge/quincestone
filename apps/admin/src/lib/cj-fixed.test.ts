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
