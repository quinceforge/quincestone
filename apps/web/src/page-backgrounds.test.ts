import { existsSync, statSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const assets = [
  ["Edge", "edge-precision.webp"],
  ["Deals", "deals-structured.webp"],
  ["Opportunities", "opportunities-horizon.webp"],
  ["Assessment", "assessment-clarity.webp"],
] as const;

describe("approved QS-DESIGN-016 cinematic backgrounds", () => {
  const css = readFileSync(resolve(process.cwd(), "src/page-backgrounds.css"), "utf8");
  it.each(assets)("ships the approved %s asset referenced by its stylesheet", (_page, name) => {
    const file = resolve(process.cwd(), "public/experience", name);
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeGreaterThan(1024);
    expect(css).toContain(`/experience/${name}`);
  });
  it("does not introduce the rejected Commerce background", () => {
    expect(css).not.toMatch(/detail-page--commerce[^}]*background-image/s);
  });
});
