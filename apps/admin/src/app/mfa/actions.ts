"use server";

import { redirect } from "next/navigation";
import { parseTotpCode, safeAdminPath, withNext } from "@/lib/platform-access";
import { createAdminServerClient } from "@/lib/supabase/server";

export type EnrolmentState =
  | { status: "idle" }
  | { status: "ready"; factorId: string; qrCode: string; secret: string }
  | { status: "error"; message: string };

// Starts Supabase TOTP enrolment for the signed-in identity. Abandoned unverified TOTP
// factors are removed first so a new QR code can be issued.
export async function startTotpEnrolment(previous: EnrolmentState): Promise<EnrolmentState> {
  void previous;
  try {
    const supabase = await createAdminServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { status: "error", message: "Your session has ended. Sign in again to enrol an authenticator." };
    const { data: factors } = await supabase.auth.mfa.listFactors();
    for (const factor of factors?.all ?? []) {
      if (factor.factor_type === "totp" && factor.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `Quincestone Admin ${new Date().toISOString().slice(0, 16)}`,
      issuer: "Quincestone Admin",
    });
    if (error || !data) return { status: "error", message: "Authenticator enrolment is unavailable. Try again later." };
    return { status: "ready", factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
  } catch {
    return { status: "error", message: "Authenticator enrolment is unavailable. Try again later." };
  }
}

// Verifies a TOTP code. On success Supabase issues an aal2 session, stored in cookies.
export async function verifyTotp(formData: FormData) {
  const next = safeAdminPath(formData.get("next"));
  const factorId = String(formData.get("factorId") ?? "");
  const code = parseTotpCode(formData.get("code"));
  if (!factorId || !code) redirect(withNext("/mfa", next, { error: "code" }));

  let failed: "code" | "unavailable" | null = null;
  try {
    const supabase = await createAdminServerClient();
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) failed = "code";
  } catch {
    failed = "unavailable";
  }
  if (failed) redirect(withNext("/mfa", next, { error: failed }));
  redirect(next);
}
