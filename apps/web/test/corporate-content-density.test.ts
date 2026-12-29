import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
const app = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");
const page = readFileSync(resolve(process.cwd(), "src/components/Page.tsx"), "utf8");
const css = readFileSync(resolve(process.cwd(), "src/corporate-content-density.css"), "utf8");
describe("Corporate content depth and responsive density", () => {
  it.each(["platform", "intelligence", "knowledge", "policies"])("provides structured %s content", key => {
    const start = app.indexOf(`${key}: { eyebrow:`);
    expect(start).toBeGreaterThan(-1);
    expect(app.slice(start, start + 1800)).toContain("sections:");
  });
  it("uses scoped responsive cards and bounded headline width", () => {
    expect(page).toContain("corporate-content-grid");
    expect(page).toContain("corporate-content-card");
    expect(css).toContain("grid-template-columns: repeat(auto-fit");
    expect(css).toContain("max-width: 15ch");
    expect(css).toContain("@media (max-width: 640px)");
  });
});
