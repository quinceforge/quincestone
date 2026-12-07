import { expect, test } from "@playwright/test";
import { openKitchenSink, overflowReport } from "./helpers";

test.describe("right-to-left (en-XB)", () => {
  test("mirrors layout, directional icons and arrow keys", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openKitchenSink(page, { dir: "rtl" });
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const brand = await page.locator(".qs-site-header__brand").boundingBox();
    const actions = await page.locator(".qs-site-header__actions").boundingBox();
    expect(brand!.x).toBeGreaterThan(actions!.x);

    const next = page.locator(".qs-pagination a").last().locator(".qs-icon");
    expect(await next.evaluate((el) => getComputedStyle(el).transform)).toBe("matrix(-1, 0, 0, 1, 0, 0)");
    const nonDirectional = page.locator('[data-test="menu"] .qs-icon');
    expect(await nonDirectional.evaluate((el) => getComputedStyle(el).transform)).toBe("none");

    const tabs = page.locator('[data-test="tabs"] [role="tab"]');
    await tabs.nth(0).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");

    const control = page.locator('[data-test="switch"] [role="switch"]');
    const thumb = control.locator(".qs-switch__thumb");
    const before = (await thumb.boundingBox())!.x;
    await control.click();
    await expect(control).toHaveAttribute("aria-checked", "true");
    await expect.poll(async () => (await thumb.boundingBox())!.x).toBeLessThan(before);
  });

  test("directional icons are not mirrored in left-to-right", async ({ page }) => {
    await openKitchenSink(page);
    const next = page.locator(".qs-pagination a").last().locator(".qs-icon");
    expect(await next.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
  });

  for (const width of [320, 390, 1440]) {
    test(`has no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openKitchenSink(page, { dir: "rtl" });
      const r = await overflowReport(page);
      expect(r.offenders).toEqual([]);
      expect(r.scrollWidth).toBeLessThanOrEqual(r.clientWidth);
    });
  }
});

test.describe("pseudo-locale (en-XA, accented and 40 percent longer)", () => {
  for (const width of [320, 390, 834, 1440]) {
    test(`expanded strings neither overflow nor get clipped at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openKitchenSink(page, { locale: "pseudo" });
      await expect(page.locator("html")).toHaveAttribute("lang", "en-XA");
      await expect(page.locator("h1")).toContainText("Kîţçĥéñ šîñķ");
      const r = await overflowReport(page);
      expect(r.offenders).toEqual([]);
      expect(r.scrollWidth).toBeLessThanOrEqual(r.clientWidth);
      const clipped = await page.evaluate(() => [...document.querySelectorAll("main *")].filter((el) => {
        const s = getComputedStyle(el);
        if (!["hidden", "clip"].includes(s.overflowX) || s.textOverflow === "ellipsis") return false;
        if (el.closest(".qs-visually-hidden, [hidden]") || el.classList.contains("qs-visually-hidden")) return false;
        // Screen-reader-only content (for example the stacked table's header row) is clipped to 1 px by design.
        const box = el.getBoundingClientRect();
        if (box.width <= 1 || box.height <= 1) return false;
        return el.scrollWidth > el.clientWidth + 1 && (el.textContent ?? "").trim().length > 0;
      }).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`));
      expect(clipped).toEqual([]);
    });
  }
});
