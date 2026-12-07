import { expect, test, type Page } from "@playwright/test";
import { openKitchenSink } from "./helpers";

const SPATIAL = /\b(all|transform|translate|scale|rotate|top|left|right|bottom|inset[a-z-]*|margin[a-z-]*)\b/;

/** Transitions that would move something on screen, and running animations whose keyframes move or scale. */
async function spatialMotion(page: Page) {
  return page.evaluate((pattern) => {
    const spatial = new RegExp(pattern);
    const moving: string[] = [];
    for (const el of document.querySelectorAll("body *")) {
      const s = getComputedStyle(el);
      const durations = s.transitionDuration.split(",").map((d) => parseFloat(d));
      s.transitionProperty.split(",").forEach((prop, i) => {
        const d = durations[i] ?? durations[0] ?? 0;
        if (d > 0 && spatial.test(prop.trim())) moving.push(`${el.tagName.toLowerCase()}.${[...el.classList].join(".")} transition ${prop.trim()} ${d}s`);
      });
    }
    for (const a of document.getAnimations()) {
      const target = (a.effect as KeyframeEffect | null)?.target as Element | null;
      // Progress spinners are essential status indicators; they keep a slowed rotation (components.css).
      if (target?.closest(".qs-spinner, .qs-spinner--inline")) continue;
      // A keyframe moves things when it translates or rotates by a non-zero amount, scales away from 1, or sets a non-identity transform.
      const nonZero = (v: unknown) => (String(v).match(/-?\d*\.?\d+/g) ?? []).some((n) => parseFloat(n) !== 0);
      const moves = (f: Record<string, unknown>) =>
        nonZero(f.translate) || nonZero(f.rotate) || (f.scale !== undefined && String(f.scale) !== "none" && (String(f.scale).match(/-?\d*\.?\d+/g) ?? []).some((n) => parseFloat(n) !== 1)) ||
        (f.transform !== undefined && !["none", "matrix(1, 0, 0, 1, 0, 0)"].includes(String(f.transform)));
      const frames = (a.effect as KeyframeEffect).getKeyframes() as Array<Record<string, unknown>>;
      if (frames.some(moves)) moving.push(`animation on ${target?.className}: ${JSON.stringify(frames.map((f) => f.translate ?? f.transform ?? f.rotate ?? f.scale))}`);
    }
    return moving;
  }, SPATIAL.source);
}

test.describe("reduced motion", () => {
  test("with prefers-reduced-motion: reduce nothing moves spatially, including opened overlays", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openKitchenSink(page);
    const root = await page.evaluate(() => {
      const s = getComputedStyle(document.documentElement);
      return { standard: s.getPropertyValue("--qs-motion-duration-standard").trim(), distance: s.getPropertyValue("--qs-motion-distance").trim() };
    });
    expect(root).toEqual({ standard: "0ms", distance: "0px" });
    expect(await spatialMotion(page)).toEqual([]);
    await page.locator('[data-test="switch"] [role="switch"]').click();
    await page.locator('[data-test="menu"] button[aria-haspopup="menu"]').click();
    expect(await spatialMotion(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await page.locator('[data-test="open-dialog"]').click();
    await expect(page.locator("dialog[open]")).toBeVisible();
    expect(await spatialMotion(page)).toEqual([]);
  });

  test("without the preference the same page does animate (the check above is sensitive)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openKitchenSink(page);
    expect((await spatialMotion(page)).length).toBeGreaterThan(0);
  });
});
