type ParsedAssessment = { answers: Record<string, string>; report: { score?: number; priority?: string; flags?: string[]; recommendation?: string } };
export function parseAssessment(message: string, structured: unknown, preliminary: unknown): ParsedAssessment {
  try {
    const envelope = structured && typeof structured === "object" && !Array.isArray(structured) && "answers" in structured
      ? { kind: "legacy_assessment_v1", answers: structured.answers, report: preliminary } : null;
    const parsed: unknown = envelope ?? JSON.parse(message);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { answers: { message }, report: {} };
    const entry = parsed as { answers?: unknown; report?: unknown; kind?: unknown };
    const rawAnswers = entry.answers;
    const answers = rawAnswers && typeof rawAnswers === "object" && !Array.isArray(rawAnswers)
      ? Object.fromEntries(Object.entries(rawAnswers).filter(([, value]) => typeof value === "string").slice(0, 25)) as Record<string, string> : {};
    // These fields are public-supplied preliminary context, not an approval or verified finding.
    const rawReport = entry.report && typeof entry.report === "object" && !Array.isArray(entry.report) ? entry.report as Record<string, unknown> : {};
    const report = {
      score: entry.kind !== "discovery_readiness_v1" && typeof rawReport.score === "number" && Number.isInteger(rawReport.score) && rawReport.score >= 0 && rawReport.score <= 100 ? rawReport.score : undefined,
      priority: entry.kind === "discovery_readiness_v1" ? "UNVERIFIED DISCOVERY INTAKE" : "UNVERIFIED LEGACY ASSESSMENT",
      flags: Array.isArray(rawReport.flags) ? rawReport.flags.filter((value): value is string => typeof value === "string").slice(0, 12) : [],
      recommendation: typeof rawReport.recommendation === "string" ? rawReport.recommendation : undefined,
    };
    return { answers, report };
  } catch {
    return { answers: { message }, report: {} };
  }
}

