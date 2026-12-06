import { describe, expect, it } from "vitest";
import { accountRedirectTarget, authReturnQuery, callbackErrorMessage, readAuthReturn } from "./return-to";

describe("Account return destinations", () => {
  it("accepts only named Quincestone destinations and same-origin paths", () => {
    expect(readAuthReturn(new URLSearchParams("return_to=shop&next=/bag?checkout=resume"))).toEqual({ returnTo: "shop", next: "/bag?checkout=resume" });
    expect(readAuthReturn(new URLSearchParams("continue=/orders/1"))).toEqual({ returnTo: null, next: "/orders/1" });
    expect(readAuthReturn({ return_to: ["app", "shop"], next: "/business/acme" })).toEqual({ returnTo: "app", next: "/business/acme" });
  });

  it("drops arbitrary and malformed cross-domain values", () => {
    for (const value of ["https://attacker.example/path", "//attacker.example", "javascript:alert(1)", "shop?next=https://attacker.example"]) {
      expect(readAuthReturn(new URLSearchParams({ return_to: value })).returnTo).toBeNull();
      expect(readAuthReturn(new URLSearchParams({ return_to: "shop", next: value })).next).toBeNull();
    }
    expect(readAuthReturn(new URLSearchParams({ next: "/\\attacker.example" })).next).toBeNull();
  });

  it("redirects to other surfaces by canonical origin and keeps Account paths relative", () => {
    expect(accountRedirectTarget({ returnTo: "shop", next: "/bag" })).toBe("https://shop.quincestone.com/bag");
    expect(accountRedirectTarget({ returnTo: "app" })).toBe("https://app.quincestone.com/");
    expect(accountRedirectTarget({ next: "/orders" })).toBe("/orders");
    expect(accountRedirectTarget({ returnTo: "https://attacker.example" })).toBe("/");
    expect(accountRedirectTarget({ returnTo: "shop", next: "//attacker.example/path" })).toBe("https://shop.quincestone.com/");
  });

  it("serializes only validated intent", () => {
    expect(authReturnQuery({ returnTo: "shop", next: "/bag" })).toBe("?return_to=shop&next=%2Fbag");
    expect(authReturnQuery({ returnTo: null, next: null })).toBe("");
  });

  it("only exposes allowlisted callback errors", () => {
    expect(callbackErrorMessage("missing_callback_code")).toContain("incomplete");
    expect(callbackErrorMessage("callback_failed")).toContain("could not be completed");
    expect(callbackErrorMessage("<script>alert(1)</script>")).toBe("");
  });
});
