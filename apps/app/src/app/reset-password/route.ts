import { authCallbackUrl, safeAuthenticatedNext } from "@/lib/auth-return";

export function GET(request: Request) {
  const url = new URL(request.url);
  const destination = new URL(authCallbackUrl(url.origin, safeAuthenticatedNext(url.searchParams.get("next")), "recovery"));
  const code = url.searchParams.get("code");
  if (code) destination.searchParams.set("code", code);
  return new Response(null, {
    status: 303,
    headers: { Location: destination.pathname + destination.search, "Cache-Control": "private, no-store" },
  });
}
