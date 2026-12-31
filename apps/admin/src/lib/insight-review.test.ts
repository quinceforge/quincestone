import { describe, expect, it } from "vitest";
import { buildReviewReport, readInsightAnswers } from "./insight-review";

describe("Insight review authority", () => {
  it("extracts only known string answers and ignores client-supplied findings, scores and state", () => {
    expect(readInsightAnswers(JSON.stringify({ answers: { leak: "  slow follow-up  ", score: "100", demand: { injected: true }, outcome: "better retention" }, report: { status: "approved", score: 100 } }))).toEqual({ leak: "slow follow-up", outcome: "better retention" });
  });
  it("rejects malformed records without inventing evidence", () => {
    for (const input of ["bad", "null", '{"answers":[]}', '{"answers":null}']) expect(readInsightAnswers(input)).toEqual({});
  });
  it("rejects incomplete and oversized final report fields", () => {
    const valid = { evidence: "Reviewed customer interviews", recommendation: "Measure response time", limitations: "No revenue data was verified" };
    expect(() => buildReviewReport({ ...valid, evidence: " " })).toThrow();
    expect(() => buildReviewReport({ ...valid, recommendation: "x".repeat(4001) })).toThrow();
    expect(buildReviewReport(valid)).toEqual({ version: 1, status: "reviewed", ...valid });
  });
});
