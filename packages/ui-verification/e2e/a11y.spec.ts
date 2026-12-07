import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";
import { openKitchenSink, type Variant } from "./helpers";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const cases: Array<{ name: string; width: number; variant: Variant }> = [
  { name: "light 1440", width: 1440, variant: { theme: "light" } },
  { name: "dark 1440", width: 1440, variant: { theme: "dark" } },
  { name: "light 390", width: 390, variant: { theme: "light" } },
  { name: "dark 390", width: 390, variant: { theme: "dark" } },
  { name: "rtl 390", width: 390, variant: { dir: "rtl" } },
  { name: "pseudo 390", width: 390, variant: { locale: "pseudo" } },
];

for (const c of cases) {
  test(`axe-core 4.14.1 WCAG 2.2 A and AA: ${c.name}`, async ({ page }) => {
    await page.setViewportSize({ width: c.width, height: 900 });
    await openKitchenSink(page, c.variant);
    await page.addScriptTag({ path: axePath });
    const result = await page.evaluate(async () => {
      // @ts-expect-error axe is injected above
      const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
      return { version: r.testEngine.version as string, violations: r.violations.map((v: { id: string; nodes: Array<{ target: string[] }> }) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`) };
    });
    expect(result.version).toBe("4.14.1");
    expect(result.violations).toEqual([]);
  });
}
