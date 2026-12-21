import { authEntryHref, safeAuthenticatedNext } from "@/lib/auth-return";

export function GET(request: Request) {
  const next = safeAuthenticatedNext(new URL(request.url).searchParams.get("next"));
  // Retired PKCE recovery entry: never relay/consume its code. A fresh
  // provider-generated code is verified by the bounded /verify-recovery POST.
  return new Response(null, {
    status: 303,
    headers: {
      Location: authEntryHref("/forgot-password", next) + "&error=expired#legacy-account",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
