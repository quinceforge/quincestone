import { describe, expect, it } from "vitest";
import { parseAssessment } from "../src/lib/assessment-view";

describe("assessment evidence view", () => {
  it("renders the evidence retained by the legacy assessment RPC", () => {
    const evidence = { version: 1, answers: { qualification: "a".repeat(1000), outcome: "Improve routing" } };
    const report = { status: "human_review", score: 42, priority: "medium", flags: ["Qualification gap"], recommendation: "Review the routing", source: "merchant_supplied_unverified" };
    const result = parseAssessment("Edge assessment submitted for Example only.", evidence, report);
    expect(result.answers).toEqual(evidence.answers);
    expect(result.report).toEqual({ score: 42, priority: "UNVERIFIED LEGACY ASSESSMENT", flags: ["Qualification gap"], recommendation: "Review the routing" });
  });
  it("does not treat discovery data as a score or provider approval", () => {
    const result = parseAssessment(JSON.stringify({ kind: "discovery_readiness_v1", answers: { identity: "observed" }, report: { score: 100, priority: "approved" } }), {}, {});
    expect(result.report.score).toBeUndefined();
    expect(result.report.priority).toBe("UNVERIFIED DISCOVERY INTAKE");
  });
  it("retains an ordinary contact message as reviewable evidence", () => {
    expect(parseAssessment("Legacy assessment text", {}, {}).answers).toEqual({ message: "Legacy assessment text" });
  });
});
