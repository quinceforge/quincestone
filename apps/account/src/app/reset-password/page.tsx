import Link from "next/link";
import { isRecoverySession, toQuincestoneSession } from "@quincestone/types/auth";
import { ResetPasswordForm } from "@/components/auth-forms";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Recovery links land here through /callback, which exchanges the one-time code
// for a recovery session. Without that session the page explains how to restart.
export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const [{ data: userData }, { data: claimsData }] = await Promise.all([supabase.auth.getUser(), supabase.auth.getClaims()]);
  const recovering = Boolean(userData.user) && isRecoverySession(toQuincestoneSession(userData.user!, claimsData?.claims));
  return <main className="auth-page"><section className="auth-card">
    <p className="eyebrow">QUINCESTONE ACCOUNT</p><h1>Choose a new password</h1>
    {recovering ? <>
      <p>Set a new password for {userData.user?.email ?? "your Quincestone identity"}. Every other session will be signed out.</p>
      <ResetPasswordForm />
    </> : <>
      <p>This page completes a password recovery link. The link may have expired or already been used.</p>
      <p className="auth-foot"><Link className="text-link" href="/forgot-password">Request a new recovery link</Link></p>
    </>}
    <p className="auth-foot"><Link href="/">Continue to Account</Link></p>
  </section></main>;
}
