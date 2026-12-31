export type SubmissionKind = "assessment_requests" | "implementation_applications" | "contact_messages";
export type SubmissionPayload = Record<string, string | {version: number; answers: Record<string,string>}>;

const assessmentKeys = ["name","email","company","website","digital_state","demand","leak","qualification","knowledge","policy","outcome"] as const;

// Preserve the canonical answer shape, including an intentionally blank optional website.
// No client-generated score or report is sent; reviewers alone establish findings.
export function buildAssessmentSubmission(input: Record<string,string>): SubmissionPayload {
  const answers = Object.fromEntries(assessmentKeys.map(key => [key, (input[key] ?? "").trim()]));
  answers.email = answers.email.toLowerCase();
  return {
    name: answers.name, email: answers.email, company: answers.company, website: answers.website,
    message: `Edge assessment submitted for ${answers.company || "business"}.`, company_site: "",
    assessment: {version: 1, answers},
  };
}

export type SubmissionResult =
  | { ok: true; reference: string }
  | { ok: false; reason: "not_configured" | "failed" | "unconfirmed"; message: string };

const unavailable = { ok:false, reason:"not_configured", message:"Online submission is currently unavailable. Your information has not been submitted. Please email hello@quincestone.com to arrange the next step." } as const;
const unconfirmed = { ok:false, reason:"unconfirmed", message:"We could not confirm receipt. Your answers are still here. Use a new verification challenge to retry the same request, or contact hello@quincestone.com." } as const;
const failed = {ok:false,reason:"failed",message:"We could not accept this request. Check your details and complete a new verification challenge, or email hello@quincestone.com."} as const;

// One in-memory retry key per form instance; never store personal payloads in web storage.
export function createSubmissionAttempt() {
  let last = "";
  let key = "";
  return (kind: SubmissionKind, payload: SubmissionPayload) => {
    const current = JSON.stringify({kind,payload});
    if (current !== last) { last=current; key=crypto.randomUUID(); }
    return key;
  };
}

export async function submit(kind: SubmissionKind, payload: SubmissionPayload, challenge?: string, requestId?: string): Promise<SubmissionResult> {
  if (!challenge || !requestId) return unavailable;
  try {
    const response = await fetch("/api/public-intake",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind,payload,challenge,requestId}),cache:"no-store"});
    if (response.status===404) return unavailable;
    const data = await response.json();
    if (!response.ok) {
      if (data?.code === "unavailable") return unavailable;
      if ([400,403,413,415,429].includes(response.status)) return failed;
      return unconfirmed;
    }
    if (data?.reference!==requestId) return unconfirmed;
    return {ok:true,reference:requestId};
  } catch { return unconfirmed; }
}
