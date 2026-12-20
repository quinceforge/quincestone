"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { requirePlatformRole } from "@/lib/platform-authority";

async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(cookiesToSet) { try { cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); } catch {} },
    },
  });
}

export async function decideAssessment(formData: FormData) {
  await requirePlatformRole("operator");
  const id = String(formData.get("assessment_id") || "");
  const decision = String(formData.get("decision") || "");
  const notes = String(formData.get("notes") || "");
  if (!id || !["approved", "changes_requested", "rejected"].includes(decision)) throw new Error("Invalid assessment decision.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_assessment_review", {
    target_assessment: id,
    target_decision: decision,
    target_notes: notes || null,
    target_report: null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/assessments");
}

export type InvitationState = { token?: string; message?: string };

export async function issueDiscoveryInvite(_previous: InvitationState, formData: FormData): Promise<InvitationState> {
  try {
    await requirePlatformRole("operator");
    if (formData.get("merchant_consent") !== "on") return { message: "Confirm the merchant agreed to receive an invitation." };
    const email = String(formData.get("merchant_email") || "").trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { message: "Enter the consenting merchant's work email." };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("issue_discovery_pilot_invite", {
      target_email: email, consent_attested: true, replace_existing: formData.get("replace_existing") === "on",
    });
    if (error?.code === "PT409") return { message: "An unused invitation exists. Replace it only if the merchant needs a new code." };
    if (error?.code === "PT429") return { message: "The invitation issuance limit has been reached." };
    if (error || typeof data !== "string" || !/^[0-9a-f]{64}$/.test(data)) return { message: "Invitation issuance could not be confirmed." };
    return { token: data };
  } catch {
    return { message: "Invitation issuance is unavailable or unauthorized." };
  }
}
