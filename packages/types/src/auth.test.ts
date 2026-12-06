import { describe, expect, it } from "vitest";
import {
  QUINCESTONE_SURFACE_ORIGINS,
  accountSignInUrl,
  authCookieOptions,
  isRecoverySession,
  meetsAal,
  parseAal,
  resolveReturnDestination,
  safeRelativePath,
  toQuincestoneSession,
  workspaceIdentityDecision,
} from "./auth";

const USER = "6f1b6b0e-6f43-4a39-9f4a-1d1b2b0c0a01";
const SESSION = "0d5e2f7a-55a8-4f0e-9b1e-3c1d2e3f4a5b";

describe("session shape and assurance", () => {
  it("derives the session from a verified user and the same subject's claims", () => {
    const session = toQuincestoneSession(
      { id: USER, email: "Person@Example.com", email_confirmed_at: "2026-12-01T00:00:00Z" },
      { sub: USER, aal: "aal2", session_id: SESSION, exp: 1_800_000_000, amr: [{ method: "password", timestamp: 1 }, { method: "totp", timestamp: 2 }] },
    );
    expect(session).toEqual({
      userId: USER,
      email: "person@example.com",
      emailVerified: true,
      aal: "aal2",
      sessionId: SESSION,
      expiresAt: 1_800_000_000,
      methods: ["password", "totp"],
    });
  });

  it("ignores claims that belong to another subject and malformed values", () => {
    const foreign = toQuincestoneSession({ id: USER, email: "a@example.com" }, { sub: "someone-else", aal: "aal2", session_id: SESSION });
    expect(foreign.aal).toBe("aal1");
    expect(foreign.sessionId).toBeNull();
    expect(foreign.emailVerified).toBe(false);
    const malformed = toQuincestoneSession({ id: USER }, { sub: USER, aal: "AAL2", session_id: "not-a-uuid", exp: "soon", amr: "password" });
    expect(malformed).toMatchObject({ aal: "aal1", sessionId: null, expiresAt: null, methods: [], email: null });
  });

  it("orders assurance levels", () => {
    expect(parseAal("aal2")).toBe("aal2");
    expect(parseAal(undefined)).toBe("aal1");
    expect(meetsAal("aal1", "aal1")).toBe(true);
    expect(meetsAal("aal2", "aal1")).toBe(true);
    expect(meetsAal("aal1", "aal2")).toBe(false);
    expect(meetsAal("aal2", "aal2")).toBe(true);
  });

  it("recognises recovery sessions", () => {
    expect(isRecoverySession({ methods: ["recovery"] })).toBe(true);
    expect(isRecoverySession({ methods: ["password"] })).toBe(false);
  });

  it("requires a verified email and, under an MFA policy, aal2 before workspace actions", () => {
    const base = toQuincestoneSession({ id: USER, email: "a@example.com", email_confirmed_at: "2026-12-01" }, { sub: USER, aal: "aal1" });
    expect(workspaceIdentityDecision(null)).toEqual({ allowed: false, reason: "unauthenticated" });
    expect(workspaceIdentityDecision({ ...base, emailVerified: false })).toEqual({ allowed: false, reason: "email_unverified" });
    expect(workspaceIdentityDecision(base)).toEqual({ allowed: true });
    expect(workspaceIdentityDecision(base, { mfaRequired: true })).toEqual({ allowed: false, reason: "aal2_required" });
    expect(workspaceIdentityDecision({ ...base, aal: "aal2" }, { mfaRequired: true })).toEqual({ allowed: true });
  });
});

describe("return destinations", () => {
  const account = { fallback: "account" as const };

  it("resolves named surfaces with a relative continuation", () => {
    expect(resolveReturnDestination({ returnTo: "shop", next: "/bag?checkout=resume#review" }, account)).toEqual({
      surface: "shop",
      url: "https://shop.quincestone.com/bag?checkout=resume#review",
    });
    expect(resolveReturnDestination({ returnTo: "app", next: "/business/acme" }, account).url).toBe("https://app.quincestone.com/business/acme");
    expect(resolveReturnDestination({ next: "/orders" }, account).url).toBe("https://account.quincestone.com/orders");
    expect(resolveReturnDestination({}, account).url).toBe("https://account.quincestone.com/");
  });

  it("accepts an absolute URL only on an exact allowlisted origin", () => {
    expect(resolveReturnDestination({ returnTo: "https://shop.quincestone.com/products/a?x=1" }, account).url).toBe(
      "https://shop.quincestone.com/products/a?x=1",
    );
    expect(resolveReturnDestination({ returnTo: "https://SHOP.quincestone.com/" }, account).surface).toBe("shop");
  });

  const openRedirectAttempts = [
    "https://attacker.example/",
    "//attacker.example/path",
    "///attacker.example",
    "/\\attacker.example",
    "\\\\attacker.example",
    "/\\/attacker.example",
    "/%5Cattacker.example",
    "https://shop.quincestone.com.attacker.example/",
    "https://shop.quincestone.com@attacker.example/",
    "https://user:pass@shop.quincestone.com/",
    "https://attacker.example/https://shop.quincestone.com",
    "https://shop.quincestone.com:8443/",
    "http://shop.quincestone.com/",
    "https://evilquincestone.com/",
    "https://quincestone.com.attacker.example/",
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "/\tattacker.example",
    "/\nattacker.example",
    "\t//attacker.example",
    " https://attacker.example",
    "/\u2028/attacker.example",
    "http://localhost:3000/",
    "shop?next=https://attacker.example",
    "app.quincestone.com",
  ];

  it.each(openRedirectAttempts)("never leaves the allowlist for returnTo %j", (attempt) => {
    const resolved = resolveReturnDestination({ returnTo: attempt }, account);
    const origin = new URL(resolved.url).origin;
    expect(Object.values(QUINCESTONE_SURFACE_ORIGINS)).toContain(origin);
    expect(resolved.url).not.toContain("attacker");
  });

  it.each(openRedirectAttempts)("never leaves the named surface for next %j", (attempt) => {
    const resolved = resolveReturnDestination({ returnTo: "shop", next: attempt }, account);
    const url = new URL(resolved.url);
    expect(url.origin).toBe("https://shop.quincestone.com");
    expect(url.host).toBe("shop.quincestone.com");
    expect(url.pathname.startsWith("//")).toBe(false);
  });

  it.each(openRedirectAttempts)("never leaves the allowlist for a bare next %j", (attempt) => {
    const resolved = resolveReturnDestination({ next: attempt }, account);
    expect(Object.values(QUINCESTONE_SURFACE_ORIGINS)).toContain(new URL(resolved.url).origin);
  });

  it("keeps percent-encoded slashes as a same-origin path", () => {
    expect(resolveReturnDestination({ returnTo: "shop", next: "/%2F%2Fattacker.example" }, account).url).toBe(
      "https://shop.quincestone.com/%2F%2Fattacker.example",
    );
  });

  it("respects the caller's surface allowlist and path rule", () => {
    const deals = { fallback: "deals" as const, allowedSurfaces: ["deals"] as const };
    expect(resolveReturnDestination({ returnTo: "shop", next: "/bag" }, deals).url).toBe("https://quincestonedeal.app/");
    expect(resolveReturnDestination({ next: "/deals/42" }, deals).url).toBe("https://quincestonedeal.app/deals/42");

    const businessOs = {
      fallback: "app" as const,
      allowedSurfaces: ["app"] as const,
      allowPath: (_surface: string, pathname: string) => pathname === "/dashboard" || pathname.startsWith("/business/"),
    };
    expect(resolveReturnDestination({ next: "/business/acme?tab=team" }, businessOs).url).toBe("https://app.quincestone.com/business/acme?tab=team");
    expect(resolveReturnDestination({ next: "/api/edge/run" }, businessOs).url).toBe("https://app.quincestone.com/");
    expect(resolveReturnDestination({ returnTo: "https://app.quincestone.com/api/x" }, businessOs).url).toBe("https://app.quincestone.com/");
  });

  it("accepts loopback only when explicitly allowed", () => {
    expect(resolveReturnDestination({ returnTo: "http://localhost:3002/bag" }, account).url).toBe("https://account.quincestone.com/");
    expect(resolveReturnDestination({ returnTo: "http://localhost:3002/bag" }, { ...account, allowLoopback: true })).toEqual({
      surface: "loopback",
      url: "http://localhost:3002/bag",
    });
    expect(resolveReturnDestination({ returnTo: "http://localhost.attacker.example/" }, { ...account, allowLoopback: true }).url).toBe(
      "https://account.quincestone.com/",
    );
  });

  it("validates relative paths against one origin", () => {
    expect(safeRelativePath("/orders/1?x=2#y", "https://account.quincestone.com")).toBe("/orders/1?x=2#y");
    expect(safeRelativePath("orders", "https://account.quincestone.com")).toBeNull();
    expect(safeRelativePath("//attacker.example", "https://account.quincestone.com")).toBeNull();
    expect(safeRelativePath("/\\attacker.example", "https://account.quincestone.com")).toBeNull();
    expect(safeRelativePath(`/${"a".repeat(3000)}`, "https://account.quincestone.com")).toBeNull();
  });

  it("builds Account sign-in links that carry only a safe path", () => {
    expect(accountSignInUrl("shop", "/bag")).toBe("https://account.quincestone.com/sign-in?return_to=shop&next=%2Fbag");
    expect(accountSignInUrl("shop", "https://attacker.example")).toBe("https://account.quincestone.com/sign-in?return_to=shop");
    expect(accountSignInUrl("app", null, "sign-up")).toBe("https://account.quincestone.com/sign-up?return_to=app");
  });
});

describe("auth cookie options", () => {
  it("shares the session across quincestone.com subdomains", () => {
    for (const host of ["account.quincestone.com", "app.quincestone.com:443", "shop.quincestone.com", "QUINCESTONE.com"]) {
      expect(authCookieOptions(host)).toEqual({ domain: ".quincestone.com", path: "/", secure: true, httpOnly: true, sameSite: "lax" });
    }
  });

  it("keeps other sites host-only and secure", () => {
    for (const host of ["quincestonedeal.app", "quincestone-app.vercel.app", "evilquincestone.com", "quincestone.com.attacker.example", null]) {
      expect(authCookieOptions(host)).toEqual({ path: "/", secure: true, httpOnly: true, sameSite: "lax" });
    }
  });

  it("drops Secure only on plain-http loopback", () => {
    expect(authCookieOptions("localhost:3001")).toEqual({ path: "/", secure: false, httpOnly: true, sameSite: "lax" });
    expect(authCookieOptions("127.0.0.1:3000").secure).toBe(false);
  });
});
