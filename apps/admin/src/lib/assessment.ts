import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(cookiesToSet) { try { cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); } catch {} },
    },
  });
}

// Assessment-specific authority returns only the current authenticated user's role.
// Do not call the removed public is_platform_* helpers or accept a client-supplied actor.
export async function requireAssessmentAuthority(required: "operator" | "admin" = "operator") {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw new Error("Unauthenticated");
  const { data, error } = await supabase.rpc("assessment_review_authority");
  if (error || (data !== "admin" && (data !== "operator" || required === "admin"))) throw new Error("Forbidden");
  return { supabase, role: data as "operator" | "admin" };
}
