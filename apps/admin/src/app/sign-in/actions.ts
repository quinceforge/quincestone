"use server";

import { redirect } from "next/navigation";
import { safeAdminPath, withNext } from "@/lib/platform-access";
import { createAdminServerClient } from "@/lib/supabase/server";

// Password sign-in establishes identity only (aal1). Platform authority additionally
// requires MFA step-up and an active platform role, both checked by the database.
export async function signIn(formData: FormData) {
  const next = safeAdminPath(formData.get("next"));
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) redirect(withNext("/sign-in", next, { error: "missing" }));

  let failed: "invalid" | "unavailable" | null = null;
  try {
    const supabase = await createAdminServerClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) failed = "invalid";
  } catch {
    failed = "unavailable";
  }
  if (failed) redirect(withNext("/sign-in", next, { error: failed }));
  redirect(withNext("/mfa", next));
}
