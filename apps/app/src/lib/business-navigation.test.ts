import { describe, expect, it } from "vitest";
import { businessPath, businessPrimaryNavigation, businessTools, isBusinessToolPath } from "./business-navigation";

describe("Business tool navigation context", () => {
  it.each(businessTools)("recognizes $path as a tool in the current business", ({ path }) => {
    expect(isBusinessToolPath(businessPath("example-business", path), "example-business")).toBe(true);
  });

  it("does not mark another business or an unrelated route as a tool", () => {
    for (const path of ["/business/another/interactions", "/business/example-business", "/business/example-business/tools", "/business/example-business/inbox", "/business/example-business/setup", "/business/example-business/unknown", "/business/example-business/interactions/unknown", "/account/orders"]) {
      expect(isBusinessToolPath(path, "example-business")).toBe(false);
    }
  });

  it("only advertises existing workspace-scoped destinations and no unverified financial controls", () => {
    const links = businessPrimaryNavigation("vehicle service");
    expect(links.map(link => link.label)).toEqual(["Overview", "Customers", "Work", "Intelligence", "Settings", "All tools"]);
    expect(links.every(link => link.href.startsWith("/business/vehicle%20service"))).toBe(true);
    expect(links.some(link => /commerce|finance|billing|payment/i.test(link.href))).toBe(false);
    expect(links.find(link => link.label === "Work")?.href).toBe(businessPath("vehicle service", "inbox"));
  });

  it("uses the same encoded workspace path as navigation links", () => {
    expect(isBusinessToolPath(businessPath("business space", "reviews"), "business space")).toBe(true);
    expect(isBusinessToolPath(businessPath("business space", "reviews"), "other")).toBe(false);
  });
});
