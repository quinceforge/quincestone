type Answers = Record<string, string>;
const fields = ["name", "email", "company", "website", "digital_state", "demand", "leak", "qualification", "knowledge", "policy", "outcome"] as const;

export function readInsightAnswers(message: string): Answers {
  try {
    const parsed: unknown = JSON.parse(message);
    if (!parsed || typeof parsed !== "object" || !("answers" in parsed) || !parsed.answers || typeof parsed.answers !== "object" || Array.isArray(parsed.answers)) return {};
    const answers = parsed.answers as Record<string, unknown>;
    return Object.fromEntries(fields.flatMap((key) => typeof answers[key] === "string" && answers[key].trim() ? [[key, answers[key].trim().slice(0, 1200)]] : []));
  } catch { return {}; }
}

export function buildReviewReport(input: { evidence: string; recommendation: string; limitations: string }) {
  const fields = [input.evidence, input.recommendation, input.limitations].map((value) => value.trim());
  if (fields.some((value) => value.length < 10 || value.length > 4000)) throw new Error("Record evidence, recommendations and limitations (10–4000 characters each).");
  return { version: 1, status: "reviewed", evidence: fields[0], recommendation: fields[1], limitations: fields[2] };
}

export type InsightAnswers = Record<string, string>;
export type InsightFinding = { area: string; observation: string; evidence: string; recommendation: string; verification: string };
export type InsightDraft = { version: 1; status: "human_review"; title: string; limitations: string[]; findings: InsightFinding[] };
export function buildInsightDraft(a: InsightAnswers): InsightDraft {
  const findings: InsightFinding[] = [];
  const add = (area: string, observation: string, evidence: string, recommendation: string, verification: string) =>
    findings.push({ area, observation, evidence, recommendation, verification });
  if (a.leak) add("Sales and customer follow-up", "Potential customer journey friction", "Customer-reported concern: " + a.leak, "Review a sample of recent inquiries and document response times, ownership and outcomes.", "Compare inquiry and completed-order records before estimating lost sales.");
  if (a.digital_state) add("Digital experience", "Digital customer journey needs validation", "Customer-reported state: " + a.digital_state, "Walk through the customer journey on mobile and desktop; record where customers cannot progress.", "Check traffic, inquiry and conversion records before assigning impact.");
  if (a.outcome) add("Business priorities", "Desired improvement", "Customer-stated objective: " + a.outcome, "Choose one measurable improvement experiment with a responsible owner and review date.", "Agree on a baseline and success measure with the business.");
  return {
    version: 1, status: "human_review", title: "Quincestone Insight — preliminary review draft",
    limitations: ["Based only on customer-supplied answers; no sales, order or revenue records independently verified.", "No monetary loss, ROI, conversion uplift or business score is asserted.", "Not a final customer report. An authorized reviewer must validate evidence and approve recommendations before delivery."],
    findings
  };
}
