import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAuthFlowPath, proxyRedirect } from "@/lib/platform-access";

// Refreshes the Supabase session and routes before any Admin page renders:
// no identity -> /sign-in, platform role in an aal1 session -> /mfa step-up.
// Pages, actions and API routes still enforce authority server-side and fail closed.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  let authenticated = false;
  let authority: unknown = null;
  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    const { data: { user } } = await supabase.auth.getUser();
    authenticated = Boolean(user);
    if (user && !isAuthFlowPath(pathname) && !pathname.startsWith("/api/")) {
      const { data, error } = await supabase.rpc("platform_session_authority");
      authority = error ? null : data;
    }
  }

  const target = proxyRedirect({ pathname, search, authenticated, authority });
  if (!target) return response;
  const redirect = NextResponse.redirect(new URL(target, request.url));
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon[.]ico$|icon[.]svg$|apple-icon[.]png$).*)"],
};
