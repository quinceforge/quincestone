import { describe, expect, it } from "vitest";
import { authCallbackUrl, authEntryHref, safeAuthenticatedNext } from "./auth-return";

describe("safeAuthenticatedNext", () => {
  it.each([null, undefined, "", "https://evil.example", "//evil.example",
    "/\\evil.example", "/\t/evil.example", "javascript:alert(1)",
    "/admin", "/account/../../admin", "/account/%2e%2e/admin",
    "https://app.quincestone.com/account", "/accounting", "/account/%2f%2fevil.example", "/account/%5cevil.example",
    "/account/%252f", "/account/%00", "/account/with space"])("rejects %s", (value) => {
    expect(safeAuthenticatedNext(value)).toBe("/account");
  });
  it.each(["/account", "/account/orders", "/business/acme-studio", "/dashboard",
    "/account/orders?filter=paid#recent"])("preserves %s", (value) => {
    expect(safeAuthenticatedNext(value)).toBe(value);
  });
});

describe("App entry links", () => {
  it("carries a validated destination between App entry pages", () => {
    expect(authEntryHref("/forgot-password", "/account/orders?filter=paid")).toBe("/forgot-password?next=%2Faccount%2Forders%3Ffilter%3Dpaid");
    expect(authEntryHref("/sign-in", "https://example.invalid")).toBe("/sign-in?next=%2Faccount");
  });

  it("routes verification and recovery through the App callback", () => {
    const origin = "https://app.quincestone.com";
    expect(authCallbackUrl(origin, "/account", "signup")).toBe(origin + "/callback?next=%2Faccount");
    expect(authCallbackUrl(origin, "/account/orders", "recovery")).toBe(origin + "/callback?next=%2Faccount%2Forders&purpose=recovery");
  });
});
