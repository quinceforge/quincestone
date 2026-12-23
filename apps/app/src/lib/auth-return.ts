const fallback = "/account";
const validationOrigin = "https://app.quincestone.com";

export function safeAuthenticatedNext(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  const rawPath = value.split(/[?#]/, 1)[0];
  if (/[\\\u0000-\u0020\u007f]/.test(rawPath) || /%(?:2f|5c|00|0a|0d|25)/i.test(rawPath)) return fallback;
  try {
    const url = new URL(value, validationOrigin);
    if (url.origin !== validationOrigin) return fallback;
    if (url.pathname === "/account" || url.pathname.startsWith("/account/") ||
        url.pathname.startsWith("/business/") || url.pathname === "/dashboard") {
      return url.pathname + url.search + url.hash;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function navigateAuthenticatedNext(value: string | null | undefined): void {
  const destination = new URL(safeAuthenticatedNext(value), window.location.origin);
  if (destination.origin !== window.location.origin) {
    window.location.replace("/account");
    return;
  }
  window.location.replace(destination.href);
}

type EntryRoute = "/sign-in" | "/sign-up" | "/forgot-password" | "/update-password";

export function authEntryHref(route: EntryRoute, next: string | null | undefined): string {
  return `${route}?next=${encodeURIComponent(safeAuthenticatedNext(next))}`;
}

export function authCallbackUrl(origin: string, next: string, purpose: "signup" | "recovery"): string {
  const url = new URL("/callback", origin);
  url.searchParams.set("next", safeAuthenticatedNext(next));
  if (purpose === "recovery") url.searchParams.set("purpose", purpose);
  return url.toString();
}

export type EntrySearchParams = Promise<{ next?: string | string[]; error?: string | string[] }>;
