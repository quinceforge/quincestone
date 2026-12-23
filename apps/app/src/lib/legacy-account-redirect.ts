// The former Account host is a navigation-only compatibility surface.
// Never exchange an origin-bound auth code or relay credentials across hosts.
export const legacyAccountHost = "account.quincestone.com";
const appOrigin = "https://app.quincestone.com";
const personalPaths = new Set([
  "/", "/profile", "/addresses", "/notifications", "/orders",
  "/orders/returns", "/payments", "/saved", "/security", "/settings", "/support",
]);

function personalPath(path: string): string | null {
  // Some historical links already used the canonical /account prefix.
  if (path === "/account") return "/account";
  if (path.startsWith("/account/")) path = path.slice("/account".length);
  if (personalPaths.has(path)) return path === "/" ? "/account" : "/account" + path;
  if (/^\/orders\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(path)) {
    return "/account" + path;
  }
  return null;
}

export function legacyAccountDestination(pathname: string): string {
  // An explicit benign fragment prevents browser inheritance of legacy auth
  // fragments across origins (RFC 9110 §10.2.2, §17.11). Only fixed paths
  // or a validated order identifier may cross this boundary.
  const destination = (path: string) => appOrigin + path + "#legacy-account";
  if (pathname === "/callback") return destination("/sign-in?error=missing_callback_code");
  if (["/reset-password", "/verify-recovery", "/update-password"].includes(pathname)) {
    return destination("/forgot-password?error=expired");
  }
  if (pathname === "/sign-in" || pathname === "/sign-up" || pathname === "/forgot-password") {
    return destination(pathname);
  }
  return destination(personalPath(pathname) ?? "/account");
}
