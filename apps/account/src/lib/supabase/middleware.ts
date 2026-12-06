import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authCookieOptions } from "@quincestone/types/auth";

// Refreshes the Supabase session on every request (the @supabase/ssr middleware
// pattern) and verifies it with the Auth server. getUser() rejects revoked
// sessions, so "sign out everywhere" takes effect on the next request.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !key) {
    return { response, user: null };
  }

  const cookieOptions = authCookieOptions(request.headers.get("host"));
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, { ...options, ...cookieOptions }));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  return { response, user };
}
