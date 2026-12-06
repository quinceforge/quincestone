"use server";
import { redirect } from "next/navigation";
import { QUINCESTONE_SURFACE_ORIGINS, safeRelativePath } from "@quincestone/types/auth";
import { createClient } from "@/lib/supabase/server";

export type SignInState = { error?: string };

export async function signInAction(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const next = safeRelativePath(String(form.get("next") ?? ""), QUINCESTONE_SURFACE_ORIGINS.deals) ?? "/deals";
  if (!email || !password) return { error: "Enter your email and password." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.code === "email_not_confirmed" ? "Verify your email address through Quincestone Account first." : "Email or password is incorrect." };
  redirect(next);
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
