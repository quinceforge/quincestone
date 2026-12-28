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
