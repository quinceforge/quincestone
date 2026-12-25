import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const layout = readFileSync(resolve(process.cwd(), "src/components/Layout.tsx"), "utf8");
const helper = readFileSync(resolve(process.cwd(), "src/lib/mobile-navigation.ts"), "utf8");
describe("Corporate mobile navigation safety", () => {
  it("integrates focus and inert cleanup helper", () => {
    expect(layout).toContain("activateMobileNavigation(shell, header, panel)");
    expect(layout).toContain("release()");
    expect(helper).toContain('setAttribute("inert", "")');
    expect(helper).toContain('removeAttribute("inert")');
  });
  it("preserves Escape close and resize close", () => {
    expect(layout).toContain('e.key==="Escape"');
    expect(layout).toContain("window.innerWidth > 1100");
  });
});
