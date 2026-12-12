import { describe, expect, it } from "vitest";
import { safeAuthenticatedNext } from "./auth-return";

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
