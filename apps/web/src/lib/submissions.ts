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
  try {
    const { data, error } = await supabase.rpc("submit_public_form", { submission_kind: kind, payload });
    if (error?.code === "PT422") return { ok: false, reason: "failed", message: "The combined assessment is too long. Shorten your answers and retry." };
    if (error?.code === "PT429") return { ok: false, reason: "failed", message: "The intake limit has been reached. Please try again later." };
    if (error || typeof data !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data)) {
      return { ok: false, reason: "failed", message: "Submission could not be confirmed. Please retry or contact Quincestone." };
    }
    return { ok: true, reference: data };
  } catch {
    return { ok: false, reason: "failed", message: "Submission could not be confirmed. Please retry or contact Quincestone." };
  }
}
