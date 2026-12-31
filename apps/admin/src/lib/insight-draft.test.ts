import { describe, expect, it } from "vitest";
import { buildInsightDraft } from "./insight-review";

describe("Insight preliminary report", () => {
  it("never invents revenue losses or assigns unsupported scores", () => {
    const report = buildInsightDraft({ leak: "Response time is too slow.", digital_state: "We get enquiries, but they are poorly qualified.", outcome: "More completed orders" });
    expect(report.status).toBe("human_review");
    expect(report.findings).toHaveLength(3);
    expect(JSON.stringify(report)).not.toMatch(/\$[0-9]|score":|roi":/i);
    expect(report.findings.every((finding) => finding.evidence && finding.verification)).toBe(true);
  });
  it("does not invent findings when answers are absent", () => {
    expect(buildInsightDraft({}).findings).toEqual([]);
  });
  it("preserves reported problems as unverified customer evidence", () => {
    const report = buildInsightDraft({ leak: "We cannot tell why opportunities are lost." });
    expect(report.findings[0].evidence).toContain("Customer-reported concern");
    expect(report.limitations).toContain("Based only on customer-supplied answers; no sales, order or revenue records independently verified.");
  });
});
