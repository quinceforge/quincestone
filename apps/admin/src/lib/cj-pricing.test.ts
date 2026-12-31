import { describe, expect, it } from "vitest";
import { priceRecommendation } from "./cj-pricing";

describe("CJ landed-cost pricing — pure and fail closed", () => {
  it("covers product, shipping and fixed costs while meeting the margin floor", () => {
    const x = priceRecommendation({
      productMinor: 10000, shippingMinor: 2500, fixedExpenseMinor: 500,
      variableFeeBps: 300, targetMarginBps: 2000,
    });
    expect(x.retailMinor).toBeGreaterThan(13000);
    expect(x.contributionMinor).toBe(x.retailMinor - 13000 - x.variableFeeMinor);
    expect(x.marginBps).toBeGreaterThanOrEqual(2000);
  });

  it.each([NaN, Infinity, -1, 1.25, 10000001])("rejects invalid supplier price %s", value => {
    expect(() => priceRecommendation({
      productMinor: value, shippingMinor: 0, fixedExpenseMinor: 0,
      variableFeeBps: 300, targetMarginBps: 2000,
    })).toThrow();
  });

  it("rejects unviable fee and margin assumptions", () => {
    expect(() => priceRecommendation({
      productMinor: 100, shippingMinor: 0, fixedExpenseMinor: 0,
      variableFeeBps: 3000, targetMarginBps: 6000,
    })).toThrow();
  });

  it("does not overstate estimated contribution across bounded price combinations", () => {
    for (const productMinor of [1, 99, 1000, 10000])
      for (const shippingMinor of [0, 101, 2500])
        for (const variableFeeBps of [0, 200, 500])
          for (const targetMarginBps of [1000, 2000, 3500]) {
            const x = priceRecommendation({
              productMinor, shippingMinor, fixedExpenseMinor: 250,
              variableFeeBps, targetMarginBps,
            });
            expect(x.contributionMinor * 10000).toBeGreaterThanOrEqual(x.retailMinor * targetMarginBps);
          }
  });
});
