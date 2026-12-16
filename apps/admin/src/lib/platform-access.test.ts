import { describe, expect, it } from "vitest";
import {
  authorityCode,
  authorityHttpError,
  decidePlatformAccess,
  mfaErrorMessage,
  parseSessionAuthority,
  parseTotpCode,
  proxyRedirect,
  safeAdminPath,
  signInErrorMessage,
  withNext,
} from "./platform-access";

const authority = (role: "admin" | "operator" | null, aal: string, admin: boolean, operator: boolean) => ({ role, aal, admin, operator });

describe("decidePlatformAccess", () => {
  it("requires an identity", () => {
    expect(decidePlatformAccess({ authenticated: false, authority: authority("admin", "aal2", true, true) }, "operator")).toEqual({ status: "unauthenticated" });
  });

  it("routes a platform role holder in an aal1 session to MFA step-up", () => {
    expect(decidePlatformAccess({ authenticated: true, authority: authority("admin", "aal1", false, false) }, "admin")).toEqual({ status: "mfa_required", role: "admin" });
    expect(decidePlatformAccess({ authenticated: true, authority: authority("operator", "aal1", false, false) }, "operator")).toEqual({ status: "mfa_required", role: "operator" });
    expect(decidePlatformAccess({ authenticated: true, authority: authority("operator", "", false, false) }, "operator")).toEqual({ status: "mfa_required", role: "operator" });
  });

  it("authorizes only the database-confirmed aal2 authority", () => {
    expect(decidePlatformAccess({ authenticated: true, authority: authority("admin", "aal2", true, true) }, "admin")).toEqual({ status: "authorized", role: "admin" });
    expect(decidePlatformAccess({ authenticated: true, authority: authority("admin", "aal2", true, true) }, "operator")).toEqual({ status: "authorized", role: "admin" });
    expect(decidePlatformAccess({ authenticated: true, authority: authority("operator", "aal2", false, true) }, "operator")).toEqual({ status: "authorized", role: "operator" });
  });

  it("never lets an operator act as administrator", () => {
    expect(decidePlatformAccess({ authenticated: true, authority: authority("operator", "aal2", false, true) }, "admin")).toEqual({ status: "forbidden" });
    expect(decidePlatformAccess({ authenticated: true, authority: authority("operator", "aal1", false, false) }, "admin")).toEqual({ status: "forbidden" });
  });

  it("fails closed for ordinary identities, RPC failures and malformed answers", () => {
    expect(decidePlatformAccess({ authenticated: true, authority: authority(null, "aal2", false, false) }, "operator")).toEqual({ status: "forbidden" });
    expect(decidePlatformAccess({ authenticated: true, authority: authority("admin", "aal2", false, false) }, "admin")).toEqual({ status: "forbidden" });
    for (const malformed of [null, undefined, true, "admin", [], {}, { role: "owner", aal: "aal2", admin: true, operator: true }, { role: "admin", aal: "aal2", admin: "true", operator: true }]) {
      expect(decidePlatformAccess({ authenticated: true, authority: malformed }, "operator")).toEqual({ status: "forbidden" });
    }
  });
});

describe("authority errors", () => {
  it("maps access to stable codes and HTTP answers", () => {
    expect(authorityCode({ status: "authorized", role: "admin" })).toBeNull();
    expect(authorityCode({ status: "unauthenticated" })).toBe("Unauthenticated");
    expect(authorityCode({ status: "mfa_required", role: "operator" })).toBe("MfaRequired");
    expect(authorityCode({ status: "forbidden" })).toBe("Forbidden");
    expect(authorityHttpError("Unauthenticated")).toEqual({ status: 401, error: "unauthenticated" });
    expect(authorityHttpError("MfaRequired")).toEqual({ status: 403, error: "mfa_required" });
    expect(authorityHttpError("Forbidden")).toEqual({ status: 403, error: "forbidden" });
    expect(authorityHttpError("anything else")).toEqual({ status: 403, error: "forbidden" });
  });
});

describe("safeAdminPath", () => {
  it("keeps same-origin Admin paths", () => {
    expect(safeAdminPath("/commerce")).toBe("/commerce");
    expect(safeAdminPath("/commerce/products/1?tab=media")).toBe("/commerce/products/1?tab=media");
  });

  it("rejects open redirects and authentication loops", () => {
    for (const value of ["https://evil.example", "//evil.example", "/\\evil.example", "evil", "", "/sign-in", "/mfa?next=/", "/sign-out", "/ok\nLocation: x", null, 42]) {
      expect(safeAdminPath(value)).toBe("/");
    }
    expect(safeAdminPath(`/${"a".repeat(600)}`)).toBe("/");
  });

  it("builds step-up and sign-in destinations", () => {
    expect(withNext("/mfa", "/commerce")).toBe("/mfa?next=%2Fcommerce");
    expect(withNext("/sign-in", "/")).toBe("/sign-in");
    expect(withNext("/sign-in", "https://evil.example", { error: "invalid" })).toBe("/sign-in?error=invalid");
  });
});

describe("proxyRedirect", () => {
  const request = { pathname: "/commerce", search: "?q=1" };

  it("sends unauthenticated requests to sign-in", () => {
    expect(proxyRedirect({ ...request, authenticated: false, authority: null })).toBe("/sign-in?next=%2Fcommerce%3Fq%3D1");
  });

  it("sends aal1 platform sessions to MFA step-up", () => {
    expect(proxyRedirect({ ...request, authenticated: true, authority: authority("operator", "aal1", false, false) })).toBe("/mfa?next=%2Fcommerce%3Fq%3D1");
  });

  it("lets aal2 and role-less sessions reach the fail-closed server checks", () => {
    expect(proxyRedirect({ ...request, authenticated: true, authority: authority("admin", "aal2", true, true) })).toBeNull();
    expect(proxyRedirect({ ...request, authenticated: true, authority: authority(null, "aal1", false, false) })).toBeNull();
    expect(proxyRedirect({ ...request, authenticated: true, authority: null })).toBeNull();
  });

  it("never redirects the authentication flow or API routes", () => {
    for (const pathname of ["/sign-in", "/mfa", "/sign-out", "/api/platform/access"]) {
      expect(proxyRedirect({ pathname, search: "", authenticated: false, authority: null })).toBeNull();
    }
  });
});

describe("form input", () => {
  it("accepts only six-digit TOTP codes", () => {
    expect(parseTotpCode("123456")).toBe("123456");
    expect(parseTotpCode(" 123 456 ")).toBe("123456");
    for (const value of ["12345", "1234567", "12a456", "", null]) expect(parseTotpCode(value)).toBeNull();
  });

  it("only renders known error messages", () => {
    expect(signInErrorMessage("invalid")).toMatch(/not accepted/);
    expect(signInErrorMessage("constructor")).toBeNull();
    expect(mfaErrorMessage("code")).toMatch(/six-digit/);
    expect(mfaErrorMessage("<script>")).toBeNull();
  });

  it("parses the database authority answer strictly", () => {
    expect(parseSessionAuthority({ role: null, aal: "aal1", admin: false, operator: false })).toEqual({ role: null, aal: "aal1", admin: false, operator: false });
    expect(parseSessionAuthority({ aal: "aal1", admin: false, operator: false })).toBeNull();
  });
});
