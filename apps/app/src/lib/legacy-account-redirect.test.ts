import { describe, expect, it } from "vitest";
import { legacyAccountDestination } from "./legacy-account-redirect";

const app = "https://app.quincestone.com";
describe("retired Account host destinations", () => {
  it.each(["profile", "addresses", "notifications", "orders", "orders/returns", "payments", "saved", "security", "settings", "support"])("preserves %s", (path) => {
    expect(legacyAccountDestination("/" + path)).toBe(app + "/account/" + path);
  });
  it("preserves the legacy root and a valid order deep link", () => {
    expect(legacyAccountDestination("/")).toBe(app + "/account");
    const id = "0ef606c4-6086-49d7-a448-4bf9bf4e5731";
    expect(legacyAccountDestination("/orders/" + id)).toBe(app + "/account/orders/" + id);
  });
  it.each(["/sign-in", "/sign-up", "/forgot-password"])("maps %s to App", (path) => {
    expect(legacyAccountDestination(path)).toBe(app + path);
  });
  it("requires reauthentication or reissued recovery on old links", () => {
    expect(legacyAccountDestination("/callback")).toBe(app + "/sign-in?error=missing_callback_code");
    expect(legacyAccountDestination("/reset-password")).toBe(app + "/forgot-password?error=expired");
  });
  it.each(["//evil.example", "/orders/%2f%2fevil.example", "/orders/../settings", "/callback?code=secret", "/api", "/admin", "/orders/another/path", "/sign-in?next=https://evil.example"])("does not forward an unrecognized path: %s", (path) => {
    expect(legacyAccountDestination(path)).toBe(app + "/account");
  });
});
