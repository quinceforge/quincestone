import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
const app = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");
const generic = ["platform","intelligence","knowledge","policies","workflows","escalations","integrations","workflow-routing","qualification","operations","industries","industries/roofing","industries/solar","industries/dental","industries/professional-services","process","research","careers"];
describe("Corporate generic page content depth", () => {
  it.each(generic)("%s has distinct substantive sections", key => {
    const label = key.includes("/") || key.includes("-") ? `"${key}"` : key;
    const start = app.indexOf(`  ${label}: { eyebrow:`);
    expect(start).toBeGreaterThan(-1);
    const end = app.indexOf("\n", start);
    const entry = app.slice(start, end);
    expect(entry).toContain("sections:");
    expect((entry.match(/(?:"title":|\btitle:)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});
