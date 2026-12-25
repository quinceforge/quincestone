import { describe, expect, it } from "vitest";
import { parseProductDraft } from "./product-draft";

function draft(overrides: Record<string, string> = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    slug: "test-product", name: "Test product", collection: "drive",
    description: "Synthetic product description", headline: "Synthetic headline",
    sku: "", currency: "", price: "", ...overrides,
  })) form.set(key, value);
  return form;
}

describe("private Admin product draft — pre-taxonomy-migration contract", () => {
  it("creates an unpriced private draft", () => {
    expect(parseProductDraft(draft())).toMatchObject({
      target_collection: "drive", target_sku: null,
      target_currency: null, target_price_amount: null,
    });
  });

  it.each([
    ["drive", "drive"], ["home", "home-outdoor"],
    ["pet", "companion"], ["travel", "travel"],
    ["home-outdoor", "home-outdoor"], ["companion", "companion"],
  ])("maps %s to existing database collection %s", (input, expected) => {
    expect(parseProductDraft(draft({ collection: input })).target_collection).toBe(expected);
  });

  it("fails closed for Work until the canonical taxonomy migration is certified", () => {
    expect(() => parseProductDraft(draft({ collection: "work" }))).toThrow(/pending canonical database migration/);
  });

  it("preserves integer minor units", () => {
    expect(parseProductDraft(draft({
      sku: "TEST-001", currency: "USD", price: "179900",
    })).target_price_amount).toBe(179900);
  });

  it.each(["0", "-1", "12.34", "1e5", "2147483648", "Infinity"])(
    "rejects unsafe minor-unit price %s", price => {
      expect(() => parseProductDraft(draft({ sku: "TEST-001", currency: "USD", price }))).toThrow();
    },
  );

  it("requires an SKU before setting price or currency", () => {
    expect(() => parseProductDraft(draft({ currency: "USD", price: "100" }))).toThrow();
  });

  it("rejects unsupported departments", () => {
    expect(() => parseProductDraft(draft({ collection: "tech" }))).toThrow();
  });
});
