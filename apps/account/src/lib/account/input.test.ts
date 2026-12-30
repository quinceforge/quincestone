import { describe, expect, it } from "vitest";
import { contentRequestKey, countryCode, optionalText, requiredText, returnItems, safeHttpsUrl, uuidField } from "./input";
describe("Account server input validation", () => {
  it("normalizes valid country codes and rejects broad values", () => {
    expect(countryCode(" ca ")).toBe("CA");
    expect(countryCode("Canada")).toBeNull();
    expect(countryCode("../")).toBeNull();
  });
  it("trims bounded required and optional values", () => {
    const form = new FormData(); form.set("name", "  Quince Stone  "); form.set("phone", "  ");
    expect(requiredText(form, "name", 40)).toBe("Quince Stone");
    expect(optionalText(form, "phone", 40)).toBeNull();
  });
  it("rejects missing and oversized values", () => {
    const form = new FormData(); form.set("subject", "x".repeat(201));
    expect(() => requiredText(form, "missing", 20)).toThrow();
    expect(() => requiredText(form, "subject", 200)).toThrow();
  });
  it("allows only absolute HTTPS links from fulfillment data", () => {
    expect(safeHttpsUrl("https://carrier.example/track/1")).toBe("https://carrier.example/track/1");
    expect(safeHttpsUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpsUrl("/relative")).toBeNull();
  });
  it("collects only positive whole return quantities for order item ids", () => {
    const item = "e7500000-0000-4000-8000-000000000001", other = "e7500000-0000-4000-8000-000000000002";
    const form = new FormData(); form.set(`quantity:${item}`, "2"); form.set(`quantity:${other}`, "0"); form.set("reason", "ignored");
    expect(returnItems(form)).toEqual([{ order_item_id: item, quantity: 2 }]);
  });
  it.each(["-1", "1.5", "1e3", "abc", "1000"])("rejects return quantity %s", (value) => {
    const form = new FormData(); form.set("quantity:e7500000-0000-4000-8000-000000000001", value);
    expect(() => returnItems(form)).toThrow();
  });
  it("keys identical return requests identically and different requests separately", () => {
    expect(contentRequestKey("return", "o", [{ q: 1 }], "reason")).toBe(contentRequestKey("return", "o", [{ q: 1 }], "reason"));
    expect(contentRequestKey("return", "o", [{ q: 1 }], "reason")).not.toBe(contentRequestKey("return", "o", [{ q: 2 }], "reason"));
    expect(contentRequestKey("x")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it("rejects an empty return and forged item keys", () => {
    const empty = new FormData(); empty.set("quantity:e7500000-0000-4000-8000-000000000001", "0");
    expect(() => returnItems(empty)).toThrow();
    const forged = new FormData(); forged.set("quantity:../../orders", "1");
    expect(() => returnItems(forged)).toThrow();
    const id = new FormData(); id.set("order_id", "not-a-uuid");
    expect(() => uuidField(id, "order_id")).toThrow();
  });
});
