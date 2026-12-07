import type { Page } from "@playwright/test";

export type Variant = { theme?: "light" | "dark"; dir?: "ltr" | "rtl"; locale?: "en" | "pseudo" };

export async function openKitchenSink(page: Page, variant: Variant = {}) {
  const q = new URLSearchParams({ theme: variant.theme ?? "light", dir: variant.dir ?? "ltr", locale: variant.locale ?? "en" });
  await page.goto(`/?${q}`);
  await page.locator("main#main").waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** Elements whose box crosses the right viewport edge (or the left edge under RTL), ignoring scroll containers and clipped content. */
export async function overflowReport(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const isScroller = (el: Element) => ["auto", "scroll"].includes(getComputedStyle(el).overflowX);
    const offenders: string[] = [];
    for (const el of document.querySelectorAll("body *")) {
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      if (box.right <= vw + 0.5 && box.left >= -0.5) continue;
      let clipped = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (isScroller(p) || ["hidden", "clip"].includes(getComputedStyle(p).overflowX)) { clipped = true; break; }
      }
      if (clipped || getComputedStyle(el).visibility === "hidden" || el.closest("[hidden], dialog:not([open])")) continue;
      offenders.push(`${el.tagName.toLowerCase()}.${[...el.classList].join(".")} [${Math.round(box.left)}, ${Math.round(box.right)}]`);
    }
    return { scrollWidth: document.documentElement.scrollWidth, clientWidth: vw, offenders: offenders.slice(0, 8) };
  });
}

/** Press Tab; WebKit needs Alt+Tab to reach links when the platform's "tab to links" preference is off. */
export async function tab(page: Page, browserName: string, shift = false) {
  const key = browserName === "webkit" ? "Alt+Tab" : "Tab";
  await page.keyboard.press(shift ? `Shift+${key}` : key);
}
