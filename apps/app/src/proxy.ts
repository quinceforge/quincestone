import { NextResponse, type NextRequest } from "next/server";
import { authEntryHref } from "@/lib/auth-return";
import { updateSession } from "@/lib/supabase/middleware";
import { legacyAccountDestination, legacyAccountHost } from "@/lib/legacy-account-redirect";

const personalOrBusinessPath = /^\/(account|business)(\/|$)/;
const protectedPath = /^\/(dashboard|onboarding|intelligence|knowledge|policies|workflows|escalations|integrations|settings)(\/|$)/;

export async function proxy(request: NextRequest) {
  if (request.nextUrl.hostname === legacyAccountHost || request.headers.get("host")?.toLowerCase() === legacyAccountHost) {
    const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
    // Do not replay old-origin form submissions, cookies, or callback query strings.
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new NextResponse(null, { status: 405, headers: { ...headers, Allow: "GET, HEAD" } });
    }
    return new NextResponse(null, {
      status: 307,
      headers: { ...headers, Location: legacyAccountDestination(request.nextUrl.pathname) },
    });
  }
  const { response, user } = await updateSession(request);

  if (!user && personalOrBusinessPath.test(request.nextUrl.pathname)) {
    const next = request.nextUrl.pathname + request.nextUrl.search;
    return NextResponse.redirect(new URL(authEntryHref("/sign-in", next), request.url), {
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  if (protectedPath.test(request.nextUrl.pathname) && !user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    { source: "/:path*", has: [{ type: "host", value: "account\\.quincestone\\.com" }] },
    "/account/:path*", "/business/:path*", "/dashboard/:path*", "/onboarding/:path*",
    "/intelligence/:path*", "/knowledge/:path*", "/policies/:path*", "/workflows/:path*",
    "/escalations/:path*", "/integrations/:path*", "/settings/:path*",
  ],
};
