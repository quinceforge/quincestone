import { NextResponse, type NextRequest } from "next/server";
import { authEntryHref } from "@/lib/auth-return";
import { updateSession } from "@/lib/supabase/middleware";

const personalOrBusinessPath = /^\/(account|business)(\/|$)/;
const protectedPath = /^\/(dashboard|onboarding|intelligence|knowledge|policies|workflows|escalations|integrations|settings)(\/|$)/;

export async function proxy(request: NextRequest) {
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
    "/account/:path*", "/business/:path*", "/dashboard/:path*", "/onboarding/:path*",
    "/intelligence/:path*", "/knowledge/:path*", "/policies/:path*", "/workflows/:path*",
    "/escalations/:path*", "/integrations/:path*", "/settings/:path*",
  ],
};
