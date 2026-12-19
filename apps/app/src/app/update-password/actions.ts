"use server";

import { createClient } from "../../lib/supabase/server";

export type PasswordUpdateResult = "complete" | "complete_signout_failed" | "invalid_password" | "account_changed" | "failed";

export async function updateRecoveryPassword(password: string, confirmation: string, expectedUserId: string): Promise<PasswordUpdateResult> {
  if (typeof password !== "string" || typeof confirmation !== "string" ||
      password.length < 8 || password.length > 1024 || password !== confirmation ||
      typeof expectedUserId !== "string" || !expectedUserId) return "invalid_password";
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user || data.user.id !== expectedUserId) return "account_changed";
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) return "failed";
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      return signOutError ? "complete_signout_failed" : "complete";
    } catch {
      return "complete_signout_failed";
    }
  } catch {
    return "failed";
  }
}
