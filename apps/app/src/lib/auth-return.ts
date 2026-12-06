import { accountSignInUrl, resolveReturnDestination, type ReturnSurface } from "@quincestone/types/auth";

// Business OS areas a person may be returned to after authenticating at Account.
function isBusinessOsReturnPath(_surface: ReturnSurface, pathname: string): boolean {
  return pathname === "/account" || pathname.startsWith("/account/")
    || pathname.startsWith("/business/") || pathname === "/dashboard"
    || pathname === "/onboarding" || pathname === "/invitations/accept";
}

/** Same-origin Business OS path to continue at, validated by the shared allowlist. */
export function safeAuthenticatedNext(value: string | null | undefined): string {
  const resolved = resolveReturnDestination({ next: value }, { fallback: "app", allowedSurfaces: ["app"], allowPath: isBusinessOsReturnPath });
  const url = new URL(resolved.url);
  const path = `${url.pathname}${url.search}${url.hash}`;
  return path === "/" ? "/account" : path;
}

/** Account owns sign-in, sign-up and recovery; Business OS sends people there. */
export function accountAuthUrl(next: string | null | undefined, page: "sign-in" | "sign-up" = "sign-in"): string {
  return accountSignInUrl("app", safeAuthenticatedNext(next), page);
}
