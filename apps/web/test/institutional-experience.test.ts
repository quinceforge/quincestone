
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
describe("Corporate experience 002 boundaries", () => {
  it("loads scoped composition after the legacy styles", () => {
    const entry = read("src/main.tsx");
    expect(entry.indexOf('import "./institutional-experience.css"')).toBeGreaterThan(entry.indexOf('import "./experience-shell.css"'));
    expect(read("src/institutional-experience.css")).toContain(".corporate-shell");
  });
  it("uses grouped mobile destinations without removing product routes", () => {
    const layout = read("src/components/Layout.tsx");
    expect(layout).toContain('aria-label="Products"');
    expect(layout).toContain('aria-label="Company and platform"');
    expect(layout).toContain('href="https://shop.quincestone.com"');
    expect(layout).toContain('href="https://app.quincestone.com"');
  });
  it("integrates three distinct detail visuals and retains original artwork references", () => {
    const detail = read("src/pages/CorporateDetails.tsx");
    expect(detail.match(/className="qs-detail-editorial"/g)).toHaveLength(3);
    expect(detail).toContain('<ApprovedVisual name="edge" eager />');
    expect(detail).toContain('<ApprovedVisual name="deals" eager />');
    expect(detail).toContain("Editorial illustration; not a product listing.");
  });
});
