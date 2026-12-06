import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Deals is its own registrable domain, so its session cookie is host-only. The
// identity is the same Quincestone Supabase identity used by Account.
const protectedPath = /^\/(new|inbox|deals)(\/|$)/;

export async function proxy(request: NextRequest) {
  const { response, user } = await updateSession(request);
  if (protectedPath.test(request.nextUrl.pathname) && !user) {
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(signIn);
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
