import { EntryShell } from "@/components/auth/entry-shell";
import { safeAuthenticatedNext, type EntrySearchParams } from "@/lib/auth-return";
import { createClient } from "@/lib/supabase/server";
import { UpdatePasswordForm } from "./update-password-form";

export const dynamic = "force-dynamic";

export default async function UpdatePasswordPage({ searchParams }: { searchParams: EntrySearchParams }) {
  const { next } = await searchParams;
  let userId: string | null = null;
  let maskedEmail: string | null = null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (!error && data.user?.email) {
      const parts = data.user.email.split("@");
      if (parts.length === 2 && parts[0] && parts[1]) {
        userId = data.user.id;
        maskedEmail = parts[0][0] + "•••@" + parts[1];
      }
    }
  } catch {
    // Fail closed if the recovery session cannot be verified.
  }
  return <EntryShell><UpdatePasswordForm next={safeAuthenticatedNext(typeof next === "string" ? next : null)} userId={userId} maskedEmail={maskedEmail} /></EntryShell>;
}
