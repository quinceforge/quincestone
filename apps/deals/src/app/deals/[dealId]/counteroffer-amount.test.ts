import { describe, expect, it } from "vitest";
import { parseCounterofferMinor } from "./counteroffer-amount";

describe("exact counteroffer amount", () => {
  it("preserves empty/open amounts and exact decimal minor units", () => {
    expect(parseCounterofferMinor("   ")).toBeNull();
    expect(parseCounterofferMinor("0")).toBe(0);
    expect(parseCounterofferMinor("1,200.50")).toBe(120050);
    expect(parseCounterofferMinor("0.1")).toBe(10);
    expect(parseCounterofferMinor("0.29")).toBe(29);
  });
  it("accepts the exact supported upper bound", () => {
    expect(parseCounterofferMinor("9,999,999,999,999.99")).toBe(999_999_999_999_999);
    expect(() => parseCounterofferMinor("10,000,000,000,000.00")).toThrow();
  });
  it("rejects ambiguous, rounded, non-decimal, malformed, or absurd values", () => {
    for (const value of ["-1", "+1", "1e3", "0x10", "1,2", "1.234", "1.", ".50", "1_000", "NaN", "Infinity", "$10", "9".repeat(65)]) {
      expect(() => parseCounterofferMinor(value), value).toThrow();
    }
  });
});
