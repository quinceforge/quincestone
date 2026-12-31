import { isSupabaseConfigured, supabase } from "./supabase";

export type SubmissionKind = "assessment_requests" | "implementation_applications" | "contact_messages";
export type SubmissionPayload = Record<string, string>;

export type SubmissionResult =
  | { ok: true; reference: string }
  | { ok: false; reason: "not_configured" | "failed"; message: string };

export async function submit(kind: SubmissionKind, payload: SubmissionPayload): Promise<SubmissionResult> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      reason: "not_configured",
      message: "Online submission is not configured yet. Please email hello@quincestone.com.",
    };
  }
  const { data, error } = await supabase.rpc("submit_public_form", { submission_kind: kind, payload });
  if (error || data == null) return { ok: false, reason: "failed", message: "Submission could not be completed. Please retry." };
  return { ok: true, reference: String(data) };
}

/** The database validates and stores the answers; no customer-supplied report or review state. */
export async function submitInsight(answers: Record<string, string>): Promise<SubmissionResult> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, reason: "not_configured", message: "Online submission is not configured yet. Please email hello@quincestone.com." };
  try {
    const { data, error } = await supabase.rpc("submit_insight_assessment", { target_answers: answers });
    if (error || typeof data !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data)) return { ok: false, reason: "failed", message: "Submission could not be completed. Please retry." };
    return { ok: true, reference: data };
  } catch {
    return { ok: false, reason: "failed", message: "Submission could not be completed. Please retry." };
  }
}
