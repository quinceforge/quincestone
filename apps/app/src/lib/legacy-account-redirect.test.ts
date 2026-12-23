import { describe, expect, it } from "vitest";
import { legacyAccountDestination } from "./legacy-account-redirect";

const app = "https://app.quincestone.com";
describe("retired Account host destinations", () => {
  it.each(["profile", "addresses", "notifications", "orders", "orders/returns", "payments", "saved", "security", "settings", "support"])("preserves %s", (path) => {
    expect(legacyAccountDestination("/" + path)).toBe(app + "/account/" + path + "#legacy-account");
  });
  it("preserves the legacy root and a valid order deep link", () => {
    expect(legacyAccountDestination("/")).toBe(app + "/account#legacy-account");
    const id = "0ef606c4-6086-49d7-a448-4bf9bf4e5731";
    expect(legacyAccountDestination("/orders/" + id)).toBe(app + "/account/orders/" + id + "#legacy-account");
  });
  it.each(["/sign-in", "/sign-up", "/forgot-password"])("maps %s to App", (path) => {
    expect(legacyAccountDestination(path)).toBe(app + path + "#legacy-account");
  });
  it("requires reauthentication or reissued recovery on old links", () => {
    expect(legacyAccountDestination("/callback")).toBe(app + "/sign-in?error=missing_callback_code#legacy-account");
    expect(legacyAccountDestination("/reset-password")).toBe(app + "/forgot-password?error=expired#legacy-account");
  });
  it("preserves known prefixed Personal bookmarks", () => {
    expect(legacyAccountDestination("/account")).toBe(app + "/account#legacy-account");
    expect(legacyAccountDestination("/account/orders")).toBe(app + "/account/orders#legacy-account");
    expect(legacyAccountDestination("/account/orders/0ef606c4-6086-49d7-a448-4bf9bf4e5731")).toBe(app + "/account/orders/0ef606c4-6086-49d7-a448-4bf9bf4e5731#legacy-account");
    expect(legacyAccountDestination("/account/admin")).toBe(app + "/account#legacy-account");
  });
  it.each(["/verify-recovery", "/update-password"])("requires a new recovery journey for %s", (path) => {
    expect(legacyAccountDestination(path)).toBe(app + "/forgot-password?error=expired#legacy-account");
  });
  it("emits the explicit benign fragment even after URL serialization", () => {
    const location = legacyAccountDestination("/callback");
    expect(new URL(location).href).toBe(app + "/sign-in?error=missing_callback_code#legacy-account");
    expect(location.endsWith("#legacy-account")).toBe(true);
    expect(location.includes("access_token")).toBe(false);
  });
  it.each(["//evil.example", "/orders/%2f%2fevil.example", "/orders/../settings", "/callback?code=secret", "/api", "/admin", "/orders/another/path", "/sign-in?next=https://evil.example"])("does not forward an unrecognized path: %s", (path) => {
    expect(legacyAccountDestination(path)).toBe(app + "/account#legacy-account");
  });
});
