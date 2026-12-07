import { expect, test } from "@playwright/test";
import { openKitchenSink, overflowReport } from "./helpers";

const WIDTHS = [320, 360, 390, 414, 600, 768, 834, 1024, 1280, 1440, 1680, 1920];

for (const width of WIDTHS) {
  test(`components fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openKitchenSink(page);
    const r = await overflowReport(page);
    expect(r.offenders).toEqual([]);
    expect(r.scrollWidth).toBeLessThanOrEqual(r.clientWidth);
    // Header: inline navigation from 1024px, a menu button below it.
    await expect(page.locator(".qs-site-header__nav")).toBeVisible({ visible: width >= 1024 });
    await expect(page.locator(".qs-site-header__toggle")).toBeVisible({ visible: width < 1024 });
    if (width < 768) {
      // Data table stacks instead of scrolling key data horizontally.
      const table = await page.locator('[data-test="table"] table').boundingBox();
      expect(table!.width).toBeLessThanOrEqual(width);
    }
  });
}

test("controls meet the 24 by 24 px target size at 320px (WCAG 2.5.8)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await openKitchenSink(page);
  // Controls with an associated <label> (the switch) take the label's box as part of their target (2.5.8 equivalent-target exception).
  const small = await page.evaluate(() => [...document.querySelectorAll('button, [role="tab"], [role="switch"], [role="menuitem"], select, input:not([type="checkbox"]):not([type="radio"])')]
    .filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && !el.closest("[hidden]") && !(el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) && (b.width < 24 || b.height < 24); })
    .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`));
  expect(small).toEqual([]);
});

test("the mobile header menu opens and exposes the navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openKitchenSink(page);
  const toggle = page.locator(".qs-site-header__toggle");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("navigation", { name: "Primary, mobile" })).toBeVisible();
});
