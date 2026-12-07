import { expect, test } from "@playwright/test";
import { openKitchenSink } from "./helpers";

// Baselines live in visual.spec.ts-snapshots/ and are generated in mcr.microsoft.com/playwright:v1.61.1-noble
// (see README.md). A baseline update is its own commit so reviewers see exactly which images changed.
const shots = [
  { name: "light-390", width: 390, height: 844, theme: "light" as const },
  { name: "dark-390", width: 390, height: 844, theme: "dark" as const },
  { name: "light-1440", width: 1440, height: 900, theme: "light" as const },
  { name: "dark-1440", width: 1440, height: 900, theme: "dark" as const },
];

for (const s of shots) {
  test(`kitchen sink ${s.name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: s.theme });
    await page.setViewportSize({ width: s.width, height: s.height });
    await openKitchenSink(page, { theme: s.theme });
    await expect(page).toHaveScreenshot(`kitchen-sink-${s.name}.png`, { fullPage: true, mask: [page.locator(".qs-spinner, .qs-spinner--inline")] });
  });
}
