import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refresh Admin cookies and require live operator authority before rendering any
 * non-entry page. API handlers and server actions still independently authorize.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let authorized = false;

  if (url && key) {
    try {
      const supabase = createServerClient(url, key, {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll(items) {
            for (const { name, value } of items) request.cookies.set(name, value);
            response = NextResponse.next({ request });
            for (const { name, value, options } of items) response.cookies.set(name, value, options);
          },
        },
      });
      const { data: { user }, error } = await supabase.auth.getUser();
      if (!error && user?.email_confirmed_at) {
        const { data, error: roleError } = await supabase.rpc("is_platform_operator", { target_user: user.id });
        authorized = !roleError && data === true;
      }
    } catch {
      // A degraded identity/authority provider is never authorization.
    }
  }

  if (!authorized && request.nextUrl.pathname !== "/sign-in") {
    const denied = NextResponse.redirect(new URL("/sign-in", request.url), 303);
    for (const cookie of response.cookies.getAll()) denied.cookies.set(cookie);
    denied.headers.set("Cache-Control", "private, no-store");
    return denied;
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2)$).*)"],
};
