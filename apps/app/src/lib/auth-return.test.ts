import { describe, expect, it } from "vitest";
import { accountAuthUrl, safeAuthenticatedNext } from "./auth-return";

describe("safeAuthenticatedNext", () => {
  it("defaults to Account", () => expect(safeAuthenticatedNext(null)).toBe("/account"));
  it("allows Account, Business and invitation destinations", () => {
    expect(safeAuthenticatedNext("/account/orders")).toBe("/account/orders");
    expect(safeAuthenticatedNext("/business/acme-studio")).toBe("/business/acme-studio");
    expect(safeAuthenticatedNext("/invitations/accept?token=abc")).toBe("/invitations/accept?token=abc");
  });
  it("rejects external, protocol-relative and backslash destinations", () => {
    expect(safeAuthenticatedNext("https://evil.example")).toBe("/account");
    expect(safeAuthenticatedNext("//evil.example")).toBe("/account");
    expect(safeAuthenticatedNext("/\\evil.example")).toBe("/account");
    expect(safeAuthenticatedNext("https://app.quincestone.com.evil.example/business/x")).toBe("/account");
  });
  it("rejects unrelated internal routes", () => {
    expect(safeAuthenticatedNext("/admin")).toBe("/account");
    expect(safeAuthenticatedNext("/api/edge/run")).toBe("/account");
  });
  it("delegates authentication to Account with an allowlisted return", () => {
    expect(accountAuthUrl("/business/acme")).toBe("https://account.quincestone.com/sign-in?return_to=app&next=%2Fbusiness%2Facme");
    expect(accountAuthUrl("https://evil.example", "sign-up")).toBe("https://account.quincestone.com/sign-up?return_to=app&next=%2Faccount");
  });
});
