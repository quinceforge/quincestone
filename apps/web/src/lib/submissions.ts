import { isSupabaseConfigured, supabase } from "./supabase";

export type SubmissionKind = "assessment_requests" | "implementation_applications" | "contact_messages";
export type SubmissionPayload = Record<string, string | {version: number; answers: Record<string,string>; report: {status:string; score:number; flags:string[]; priority:string; recommendation:string}}>;

export type SubmissionResult =
  | { ok: true; reference: string }
  | { ok: false; reason: "not_configured" | "failed" | "unconfirmed"; message: string };

const unavailable = { ok:false, reason:"not_configured", message:"Online submission is currently unavailable. Your information has not been submitted. Please email hello@quincestone.com to arrange the next step." } as const;
const unconfirmed = { ok:false, reason:"unconfirmed", message:"We could not confirm receipt. Your answers are still here. Please contact hello@quincestone.com before trying again to avoid duplicate submissions." } as const;
const referencePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function submit(kind: SubmissionKind, payload: SubmissionPayload): Promise<SubmissionResult> {
  if (!isSupabaseConfigured || !supabase) return unavailable;
  try {
    const { data, error } = await supabase.rpc("submit_public_form", { submission_kind: kind, payload });
    // The pending server contract returns a UUID. A missing endpoint never authorizes a direct table write.
    if (error?.code === "PGRST202" || error?.code === "42883") return unavailable;
    if (error) return unconfirmed;
    if (typeof data !== "string" || !referencePattern.test(data)) return unconfirmed;
    return { ok: true, reference: data };
  } catch {
    return unconfirmed;
  }
}
