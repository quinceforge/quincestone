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
