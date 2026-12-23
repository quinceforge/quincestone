import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = new URL("./", import.meta.url);
const canonical = readFileSync(fileURLToPath(new URL("./brand.css", root)), "utf8");
const candidate = readFileSync(fileURLToPath(new URL("./commercial-candidate.css", root)), "utf8");
const expected = {
  forest: "#146B5A",
  charcoal: "#18221E",
  chalk: "#F5F2E9",
  white: "#FFFFFF",
  mineral: "#DFE8E1",
  "deep-forest": "#10231D",
  quince: "#D9AA47",
  mint: "#83CBB2",
} as const;

describe("QS-GLOBAL-001.5 palette governance", () => {
  it("preserves the existing QVS institutional identity and approved font stack", () => {
    expect(canonical).toContain("--qs-absolute-black: #080808");
    expect(canonical).toContain("--qs-titanium: #8D9196");
    expect(canonical).toContain("--qs-platinum: #DCE0E4");
    expect(canonical).toContain('data-qs-palette="approved"');
    expect(canonical).toContain("--qs-font-sans:");
  });
  it("requires explicit commercial candidate opt-in and exact approved swatches", () => {
    expect(candidate).toContain(':root[data-qs-experience="commercial-candidate"]');
    for (const [name, color] of Object.entries(expected)) {
      expect(candidate).toContain(`--qs-commerce-${name}: ${color}`);
    }
  });
  it("preserves the institutional repository README rather than replacing it with asset instructions", () => {
    const readme = readFileSync(fileURLToPath(new URL("../../../README.md", root)), "utf8");
    expect(readme).toContain("# Quincestone");
    expect(readme).toContain("Understand demand. Operate what happens next. Scale what works.");
    expect(readme).toContain("## Product and application authority");
    expect(readme.length).toBeGreaterThan(10000);
    expect(readme.startsWith("# Quincestone approved cinematic assets")).toBe(false);
  });
  it("does not override global semantic, font or authority tokens", () => {
    const declarations = [...candidate.matchAll(/(?:^|\n)\s*(--[\w-]+)\s*:/g)].map(match => match[1]);
    expect(declarations.length).toBeGreaterThan(8);
    expect(declarations.every(name => name.startsWith("--qs-commerce-"))).toBe(true);
    expect(candidate).not.toContain("@import");
  });
});
