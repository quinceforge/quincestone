import { expect, test } from "@playwright/test";
import { openKitchenSink, tab } from "./helpers";

test.describe("keyboard navigation", () => {
  test("the skip link is the first tab stop and moves focus to main", async ({ page, browserName }) => {
    await openKitchenSink(page);
    await tab(page, browserName);
    await expect(page.locator(".qs-skip-link")).toBeFocused();
    await expect(page.locator(".qs-skip-link")).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page.locator("main#main")).toBeFocused();
  });

  test("every tab stop shows a visible focus indicator", async ({ page, browserName }) => {
    await openKitchenSink(page);
    const seen: string[] = [];
    for (let i = 0; i < 30; i++) {
      await tab(page, browserName);
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        // Composite fields (search) draw the ring on their wrapper through :focus-within.
        const ringed = (node: Element) => { const s = getComputedStyle(node); return (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) || (s.boxShadow !== "none" && s.boxShadow !== ""); };
        const wrapper = el.closest(".qs-search");
        const ring = ringed(el) || (wrapper !== null && ringed(wrapper));
        return { id: `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}${el.getAttribute("role") ? `[role=${el.getAttribute("role")}]` : ""}`, ring };
      });
      if (!info) continue;
      seen.push(info.id);
      expect.soft(info.ring, `focus indicator on ${info.id}`).toBe(true);
    }
    expect(seen.length).toBeGreaterThan(20);
  });

  test("tabs follow the roving tabindex pattern", async ({ page }) => {
    await openKitchenSink(page);
    const tabs = page.locator('[data-test="tabs"] [role="tab"]');
    await tabs.nth(0).focus();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(1)).toBeFocused();
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(tabs.nth(0)).toHaveAttribute("tabindex", "-1");
    await page.keyboard.press("End");
    await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Home");
    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(tabs.nth(2)).toBeFocused();
  });

  test("menu button opens with the keyboard, moves with arrows and returns focus on Escape", async ({ page }) => {
    await openKitchenSink(page);
    const trigger = page.locator('[data-test="menu"] button[aria-haspopup="menu"]');
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const items = page.locator('[role="menu"] [role="menuitem"]');
    await expect(items.nth(0)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press("End");
    await expect(items.nth(2)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(0)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator('[role="menu"]')).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("dialog keeps focus inside, closes on Escape and restores focus to its opener", async ({ page, browserName }) => {
    await openKitchenSink(page);
    const opener = page.locator('[data-test="open-dialog"]');
    await opener.focus();
    await page.keyboard.press("Enter");
    const dialog = page.locator("dialog.qs-dialog[open]");
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 8; i++) {
      await tab(page, browserName);
      // A modal <dialog> makes the rest of the page inert: focus is inside the dialog or has left the document (browser UI).
      const where = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return "outside-document";
        return el.closest("dialog[open]") ? "dialog" : `page:${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`;
      });
      expect(["dialog", "outside-document"]).toContain(where);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test("tooltip describes its focused trigger and Escape hides it without moving focus", async ({ page }) => {
    await openKitchenSink(page);
    const trigger = page.getByRole("button", { name: "Copy reference" });
    const bubble = page.locator(".qs-tooltip").filter({ has: trigger }).getByRole("tooltip");
    await trigger.focus();
    await expect(bubble).toBeVisible();
    await expect(trigger).toHaveAccessibleDescription("Copies the reference");
    await page.keyboard.press("Escape");
    await expect(bubble).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.blur();
    await trigger.focus();
    await expect(bubble).toBeVisible();
  });

  test("switch toggles with Space and exposes its state", async ({ page }) => {
    await openKitchenSink(page);
    const control = page.locator('[data-test="switch"] [role="switch"]');
    await control.focus();
    await expect(control).toHaveAttribute("aria-checked", "false");
    await page.keyboard.press("Space");
    await expect(control).toHaveAttribute("aria-checked", "true");
    await expect(control).toHaveAccessibleName(/Two-step verification/);
  });
});
