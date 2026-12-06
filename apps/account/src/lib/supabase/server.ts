import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { authCookieOptions } from "@quincestone/types/auth";

export async function createClient() {
  const cookieStore = await cookies();
  const cookieOptions = authCookieOptions((await headers()).get("host"));
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !key) throw new Error("Supabase server configuration is missing.");
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, {
    cookieOptions,
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(cookiesToSet) {
        // Server Components cannot write cookies; proxy.ts refreshes the session instead.
        try { cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, { ...options, ...cookieOptions })); } catch {}
      },
    },
  });
}
