import { strict as assert } from "node:assert";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "/tmp/qs-browser/node_modules/playwright/index.mjs";

const shop = "http://127.0.0.1:4110";
const admin = "http://127.0.0.1:4111";
const api = "http://127.0.0.1:4119";
const report = { sha: process.env.CERTIFIED_SOURCE_SHA, mode: "loopback, synthetic catalog, signed out", checks: [], errors: [] };
const out = "commerce-evidence";
await mkdir(out, { recursive: true });
const departments = ["drive", "home", "pet", "travel", "work"];
const fixtures = departments.map((slug, i) => ({
  slug, id: "fixture-" + slug, name: "Fixture " + slug, description: "Browser test only",
  collection: ["drive", "home-outdoor", "companion", "travel", "work"][i],
  variant_id: "22222222-2222-4222-8222-22222222222" + i,
  sku: "TEST-" + slug, price_amount: 2500, currency: "USD", option_values: {},
}));
async function ready(url) {
  for (let i = 0; i < 60; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch { /* Wait for Next to listen. */ }
    await sleep(500);
  }
  throw new Error("Local server unavailable " + url);
}
const browser = await chromium.launch();
try {
  await Promise.all([ready(shop), ready(admin + "/commerce")]);
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(10000);
  page.on("pageerror", error => report.errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") report.errors.push(message.text().slice(0, 250));
  });
  await page.route("**/*", async route => {
    const request = route.request();
    const { origin, pathname } = new URL(request.url());
    if (origin === api && pathname === "/rest/v1/commerce_catalog" && ["GET", "OPTIONS"].includes(request.method())) {
      return route.fulfill({ json: fixtures, headers: {
        "access-control-allow-origin": shop, "access-control-allow-methods": "GET, OPTIONS",
        "access-control-allow-headers": request.headers()["access-control-request-headers"] || "*",
      } });
    }
    if ([shop, admin].includes(origin) && request.method() === "GET") return route.continue();
    report.errors.push("Unexpected " + request.method() + " request to " + origin + pathname);
    return route.abort();
  });
  const visit = async url => {
    const result = await page.goto(url, { waitUntil: "load" });
    assert.equal(result?.status(), 200, url);
  };
  async function capture(label, width) {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const size = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
    await page.screenshot({ path: out + "/" + label + "-" + width + ".png", animations: "disabled" });
    assert.equal(size[0], width);
    if (size[1] > width + 1) report.errors.push(label + " overflow " + size.join(" -> "));
    if (label !== "signed-out-admin") {
      const contrast = await page.locator("main h1").first().evaluate(heading => {
        function luminance(rgb) {
          const [r, g, b] = rgb.match(/[0-9.]+/g).slice(0, 3).map(value => {
            const v = Number(value) / 255;
            return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
          });
          return r * 0.2126 + g * 0.7152 + b * 0.0722;
        }
        const ink = luminance(getComputedStyle(heading).color);
        let el = heading;
        while (el && getComputedStyle(el).backgroundColor === "rgba(0, 0, 0, 0)") el = el.parentElement;
        if (!el) throw new Error("Missing heading background");
        const paper = luminance(getComputedStyle(el).backgroundColor);
        return (Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05);
      });
      assert.ok(contrast >= 4.5, label + " heading contrast " + contrast);
      report.checks.push([label + " heading contrast", width, contrast]);
    }
    report.checks.push([label, ...size]);
  }
  for (const width of [1440, 1280, 1024, 768, 430, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await visit(shop);
    await page.locator("main a[href='/product/drive']").first().waitFor();
    const departmentLinks = page.locator("#departments").getByRole("link");
    assert.deepEqual(await departmentLinks.evaluateAll(links => links.map(a => a.pathname)), departments.map(d => "/" + d));
    await capture("home", width);
    const menu = page.getByRole("button", { name: "Menu", exact: true });
    const dialog = page.getByRole("dialog", { name: "Shop menu" });
    await menu.focus();
    await page.keyboard.press("Enter");
    await dialog.waitFor();
    assert.equal(await dialog.locator(".menuDepartments a[href='/work']").count(), 1);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    const desktopNav = page.getByRole("navigation", { name: "Departments", exact: true });
    const wide = await desktopNav.isVisible();
    if (!wide) await menu.click();
    const work = (wide ? desktopNav : dialog).getByRole("link", { name: "Work", exact: true });
    await work.focus();
    await page.keyboard.press("Enter");
    await page.waitForURL(shop + "/work");
    await page.locator("main a[href='/product/work']").waitFor();
    await capture("work", width);
    await visit(admin + "/commerce");
    await page.getByRole("heading", { name: "Operations are fail-closed." }).waitFor();
    assert.equal(await page.locator("form").count(), 0);
    await capture("signed-out-admin", width);
    console.log("Checked home, keyboard navigation, Work and signed-out Admin at", width);
  }
  for (const slug of ["drive", "home-outdoor", "companion", "travel", "work"]) {
    const canonical = ({ "home-outdoor": "home", companion: "pet" })[slug] || slug;
    await visit(shop + "/" + slug);
    await page.waitForURL(shop + "/" + canonical);
    await page.locator("main a[href='/product/" + canonical + "']").waitFor();
    assert.equal(await page.locator("main .tiles article").count(), 1);
    report.checks.push([slug, canonical]);
  }
  await page.locator("main a[href='/product/work']").click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await page.getByRole("link", { name: /View bag/ }).click();
  await page.locator("main").getByText("TEST-work").waitFor();
  await page.reload();
  await page.locator("main").getByText("TEST-work").waitFor();
  await page.getByRole("button", { name: "Remove" }).click();
  await page.getByText("Your bag is empty.").waitFor();
  report.checks.push("bag add, reload and remove");
  const id = "f3000000-0000-4000-8000-000000000001";
  for (const [path, title] of [
    ["products/new", "Product authoring is unavailable."],
    ["products/" + id, "Product operations are fail-closed."],
    ["products/" + id + "/manage", "Authority required."],
    ["media", "Media operations are fail-closed."],
  ]) {
    await visit(admin + "/commerce/" + path);
    await page.getByRole("heading", { name: title }).waitFor();
    assert.equal(await page.locator("form").count(), 0);
    report.checks.push("denied " + path);
  }
  assert.equal((await page.request.get(admin + "/api/media-preview/" + id)).status(), 404);
  report.checks.push("private image denied");
  assert.deepEqual(report.errors, []);
  console.log("Commerce smoke checks passed", report.checks.length);
} catch (error) {
  report.errors.push(String(error));
  throw error;
} finally {
  await writeFile(out + "/report.json", JSON.stringify(report, null, 2));
  await browser.close();
}
