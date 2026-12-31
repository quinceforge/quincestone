import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");
const component = readFileSync(resolve(process.cwd(), "src/components/Page.tsx"), "utf8");

describe("Corporate page-specific conversion paths", () => {
  it("keeps contextual actions configurable without changing default assessment behavior", () => {
    expect(component).toContain("primaryAction = { label: \"Start with an assessment\"");
    expect(component).toContain("const primary = journey?.primary ?? primaryAction;");
    expect(component).toContain("const secondary = journey?.secondary ?? secondaryAction;");
    expect(component).toContain("to={primary.to}");
    expect(component).toContain("to={secondary.to}");
  });
  it.each(["research", "careers", "industries", "process"])("assigns %s a relevant action", key => {
    const start = source.indexOf(`  ${key}: { eyebrow:`);
    expect(start).toBeGreaterThan(-1);
    const entry = source.slice(start, source.indexOf("\n", start));
    expect(entry).toContain("primaryAction:");
    expect(entry).toContain("secondaryAction:");
  });
  it("does not claim unapproved careers openings", () => {
    expect(source).toContain("Only formally approved vacancies will be advertised");
  });
});
