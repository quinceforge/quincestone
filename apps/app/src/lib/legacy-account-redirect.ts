// The former Account host is a navigation-only compatibility surface.
// Never exchange an origin-bound auth code or relay credentials across hosts.
export const legacyAccountHost = "account.quincestone.com";
const appOrigin = "https://app.quincestone.com";
const personalPaths = new Set([
  "/", "/profile", "/addresses", "/notifications", "/orders",
  "/orders/returns", "/payments", "/saved", "/security", "/settings", "/support",
]);

function personalPath(path: string): string | null {
  if (personalPaths.has(path)) return path === "/" ? "/account" : "/account" + path;
  if (/^\/orders\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(path)) {
    return "/account" + path;
  }
  return null;
}

export function legacyAccountDestination(pathname: string): string {
  // Only fixed destinations or a validated order identifier cross the boundary.
  if (pathname === "/callback") return appOrigin + "/sign-in?error=missing_callback_code";
  if (pathname === "/reset-password") return appOrigin + "/forgot-password?error=expired";
  if (pathname === "/sign-in" || pathname === "/sign-up" || pathname === "/forgot-password") {
    return appOrigin + pathname;
  }
  return appOrigin + (personalPath(pathname) ?? "/account");
}
