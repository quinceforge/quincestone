// Acceptance evidence for the QVS 4 proposal, beyond verify.mjs. Run after render.mjs and render-boards.mjs:
//   node source/acceptance.mjs
// Writes verification/acceptance.{json,md}. Four checks:
//   1. Manual contrast review: every colour-contrast item axe-core could not decide is resolved by pixel sampling.
//   2. Accessibility-tree walkthrough: landmarks, heading outline, unnamed controls and Tab order per composition.
//      This is a proxy for a screen reader, not VoiceOver, NVDA or TalkBack.
//   3. Font performance on a throttled connection over HTTP: FCP, LCP, font arrival and CLS.
//   4. Responsive sweep of the compositions: overflow, target size, smallest text and h1 above the fold.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { createReadStream, existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { APPS, site } from "./render.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");
const out = { generated: new Date().toISOString(), contrast: [], tree: [], fonts: [], responsive: [] };
if (!existsSync(join(site, "web.html"))) throw new Error("Run node source/render.mjs and node source/render-boards.mjs first.");

// Static HTTP server so network throttling applies (file:// is never throttled).
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml" };
const server = createServer((req, res) => {
  const p = join(site, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(site) || !existsSync(p) || statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream", "cache-control": "no-store" });
  createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();

// ------------------------------------------------------------------ 1. contrast review by pixel sampling
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const targets = [...Object.keys(APPS).map((a) => ({ name: a, file: `${a}.html`, theme: APPS[a].theme })),
  ...readdirSync(site).filter((f) => f.startsWith("board-") && (f.includes("components") || f.includes("states") || f.includes("i18n"))).map((f) => ({ name: f.replace(".html", ""), file: f, theme: f.includes("dark") ? "dark" : "light" }))];
// Boards are fixed 1440 px presentation layouts: at 390 px their columns crush and overlap, which is not a
// property of the components. Components are covered at 390 px by the compositions.
for (const t of targets) for (const w of t.name.startsWith("board-") ? [1440] : [1440, 390]) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 }, colorScheme: t.theme });
  await page.goto(base + t.file);
  await page.evaluate(() => document.fonts.ready);
  await page.addScriptTag({ path: axePath });
  const nodes = await page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const res = await axe.run(document, { runOnly: { type: "rule", values: ["color-contrast"] }, resultTypes: ["incomplete"] });
    return res.incomplete.flatMap((v) => v.nodes.map((n) => ({ selector: n.target.join(" "), reason: (n.any[0]?.message ?? "").split(".")[0] })));
  });
  for (const [i, n] of nodes.entries()) {
    const el = page.locator(n.selector).first();
    await el.scrollIntoViewIfNeeded();
    const info = await el.evaluate((e) => {
      const cs = getComputedStyle(e);
      const c = document.createElement("canvas").getContext("2d"); c.fillStyle = cs.color; c.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = c.getImageData(0, 0, 1, 1).data;
      const size = parseFloat(cs.fontSize), weight = parseInt(cs.fontWeight, 10);
      return { fg: [r, g, b], alpha: a / 255, size, weight, large: size >= 24 || (size >= 18.66 && weight >= 700), text: e.textContent.trim().slice(0, 40) };
    });
    const box = await el.boundingBox();
    if (!box || box.width < 1 || box.height < 1) { out.contrast.push({ target: t.name, width: w, ...n, ...info, result: "not rendered" }); continue; }
    // Glyph pixels: compare the element's box with its text visible and with its text transparent. Pixels that
    // change are glyphs; the background behind them is read from the transparent screenshot at those positions.
    const clip = { x: Math.max(0, box.x), y: Math.max(0, box.y), width: Math.min(box.width, w - Math.max(0, box.x)), height: Math.min(box.height, 400) };
    const withText = await page.screenshot({ clip });
    await page.addStyleTag({ content: `[data-qs-probe="${t.name}-${w}-${i}"], [data-qs-probe="${t.name}-${w}-${i}"] * { color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important; }` });
    await el.evaluate((e, k) => e.setAttribute("data-qs-probe", k), `${t.name}-${w}-${i}`);
    const noText = await page.screenshot({ clip });
    await el.evaluate((e) => e.removeAttribute("data-qs-probe"));
    const px = await page.evaluate(async ([a64, b64]) => {
      const load = async (b) => { const img = new Image(); img.src = "data:image/png;base64," + b; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height).data; };
      const [A, B] = [await load(a64), await load(b64)]; const s = [];
      for (let k = 0; k < A.length; k += 4) if (Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]) > 40) s.push([B[k], B[k + 1], B[k + 2]]);
      return s;
    }, [withText.toString("base64"), noText.toString("base64")]);
    if (!px.length) { out.contrast.push({ target: t.name, width: w, ...n, ...info, result: "no visible glyphs" }); continue; }
    const fg = (bg) => info.fg.map((c, k) => Math.round(c * info.alpha + bg[k] * (1 - info.alpha)));
    const ratios = px.map((bg) => ratio(fg(bg), bg)).sort((x, y) => x - y);
    const min = ratios[0], p10 = ratios[Math.floor(ratios.length * 0.1)];
    const need = info.large ? 3 : 4.5;
    out.contrast.push({ target: t.name, width: w, selector: n.selector, reason: n.reason, text: info.text, size: info.size, large: info.large, need, glyphPixels: px.length, min: +min.toFixed(2), p10: +p10.toFixed(2), result: min >= need ? "pass" : "FAIL" });
  }
  await page.close();
}

// ------------------------------------------------------------------ 2. accessibility tree walkthrough
for (const a of Object.keys(APPS)) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: APPS[a].theme });
  await page.goto(base + `${a}.html`);
  await page.evaluate(() => document.fonts.ready);
  const snapshot = await page.locator("body").ariaSnapshot();
  const facts = await page.evaluate(() => {
    const name = (e) => (e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") && e.getAttribute("aria-labelledby").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ") || e.textContent
      || [...e.querySelectorAll("[aria-label], img[alt]")].map((d) => d.getAttribute("aria-label") || d.getAttribute("alt")).join(" ") || e.getAttribute("title") || e.getAttribute("placeholder") || "").trim().replace(/\s+/g, " ");
    const visible = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
    const landmarks = [...document.querySelectorAll("header, nav, main, footer, aside, [role=banner], [role=navigation], [role=main], [role=contentinfo], [role=complementary], [role=search], section[aria-labelledby]")]
      .filter((e) => !e.closest("[aria-hidden=true]")).map((e) => `${e.getAttribute("role") || e.tagName.toLowerCase()}${e.getAttribute("aria-label") ? ` "${e.getAttribute("aria-label")}"` : ""}`);
    const headings = [...document.querySelectorAll("h1, h2, h3, h4")].filter(visible).map((h) => ({ level: +h.tagName[1], text: h.textContent.trim().replace(/\s+/g, " ").slice(0, 60) }));
    let skips = 0; for (let k = 1; k < headings.length; k++) if (headings[k].level > headings[k - 1].level + 1) skips++;
    const controls = [...document.querySelectorAll("a[href], button, input, select, textarea, [role=button], [role=tab], [role=img], svg[role=img]")].filter(visible);
    const unnamed = controls.filter((e) => !name(e) && !(e.labels && e.labels.length) && !e.closest("[aria-hidden=true]")).map((e) => e.outerHTML.slice(0, 120));
    const images = [...document.querySelectorAll("[role=img], img")].filter(visible).map((e) => name(e) || e.getAttribute("alt") || "(no name)");
    return { landmarks, headings, h1: headings.filter((h) => h.level === 1).length, skips, unnamed, images, skipLinkFirst: document.querySelector("a")?.textContent.trim().toLowerCase().startsWith("skip") ?? false };
  });
  const tab = [];
  for (let k = 0; k < 12; k++) {
    await page.keyboard.press("Tab");
    tab.push(await page.evaluate(() => { const e = document.activeElement; const n = e.getAttribute("aria-label") || e.textContent.trim() || [...e.querySelectorAll("[aria-label]")].filter((d) => d.getClientRects().length).map((d) => d.getAttribute("aria-label")).join(" "); return `${e.tagName.toLowerCase()}: ${n.trim().replace(/\s+/g, " ").slice(0, 40)}`; }));
  }
  out.tree.push({ app: a, ...facts, tabOrder: tab, snapshotLines: snapshot.split("\n").length, snapshotHead: snapshot.split("\n").slice(0, 40).join("\n") });
  await page.close();
}

// ------------------------------------------------------------------ 3. font performance, throttled
// Lighthouse mobile throttling values: 150 ms round trip, 1.6 Mbps down, 750 kbps up, 4x CPU slowdown.
const NET = { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 };
for (const a of ["web", "shop", "business-os"]) {
  const runs = [];
  for (let k = 0; k < 3; k++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: APPS[a].theme });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", NET);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => {
      window.__cls = 0; window.__lcp = 0; window.__shifts = [];
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__shifts.push({ t: Math.round(e.startTime), v: +e.value.toFixed(4) }); } }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    });
    await page.goto(base + `${a}.html`, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState("networkidle");
    const m = await page.evaluate(() => {
      const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null;
      const fonts = performance.getEntriesByType("resource").filter((r) => r.name.endsWith(".woff2")).map((r) => ({ file: r.name.split("/").pop(), end: Math.round(r.responseEnd), bytes: r.transferSize || r.encodedBodySize }));
      return { fcp: Math.round(fcp), lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(4), shifts: window.__shifts, fonts, fontsEnd: Math.max(0, ...fonts.map((f) => f.end)) };
    });
    runs.push(m);
    await ctx.close();
  }
  const med = (k) => runs.map((r) => r[k]).sort((x, y) => x - y)[1];
  out.fonts.push({ app: a, fcp: med("fcp"), lcp: med("lcp"), fontsEnd: med("fontsEnd"), cls: med("cls"), runs });
}

// ------------------------------------------------------------------ 4. responsive sweep
const SWEEP = [320, 360, 390, 414, 768, 834, 1024, 1280, 1440, 1920];
for (const a of ["web", "shop"]) for (const w of SWEEP) {
  const page = await browser.newPage({ viewport: { width: w, height: w < 768 ? 844 : 900 }, colorScheme: APPS[a].theme });
  await page.goto(base + `${a}.html`);
  await page.evaluate(() => document.fonts.ready);
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const visible = (e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
    const all = [...document.querySelectorAll("a[href], button, input, select, [role=tab]")].filter(visible);
    const rects = all.map((e) => e.getBoundingClientRect());
    const small = all.filter((e, k) => {
      const b = rects[k];
      if (b.width >= 24 && b.height >= 24) return false;
      if (getComputedStyle(e).display === "inline" && e.closest("p, li")) return false; // inline links in text are exempt (WCAG 2.5.8)
      // Spacing exception (WCAG 2.5.8): a 24 px circle centred on the target must not intersect another target.
      const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      const hit = rects.some((o, j) => j !== k && !all[j].contains(e) && !e.contains(all[j]) && Math.max(o.left - cx, 0, cx - o.right) ** 2 + Math.max(o.top - cy, 0, cy - o.bottom) ** 2 < 144);
      return hit;
    }).map((e) => `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") || e.textContent).trim().slice(0, 24)}" ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
    const sizes = [...document.querySelectorAll("body *")].filter((e) => visible(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize));
    const h1 = document.querySelector("h1").getBoundingClientRect();
    return { scrollWidth: document.documentElement.scrollWidth, vw, smallTargets: small.slice(0, 6), smallTargetCount: small.length, minText: Math.min(...sizes), h1Bottom: Math.round(h1.bottom), h1AboveFold: h1.bottom <= vh };
  });
  out.responsive.push({ app: a, width: w, overflow: r.scrollWidth > r.vw, ...r });
  await page.close();
}

await browser.close();
server.close();

// ------------------------------------------------------------------ report
writeFileSync(join(root, "verification/acceptance.json"), JSON.stringify(out, null, 2) + "\n");
const fails = out.contrast.filter((c) => c.result === "FAIL");
let md = `# Acceptance evidence (computed)\n\nGenerated by \`source/acceptance.mjs\` on ${out.generated.slice(0, 10)} with Playwright (Chromium) against the proposal compositions served over local HTTP. These are machine results, not production evidence and not user research.\n\n`;
md += `| Check | Result |\n| --- | --- |\n`;
md += `| Contrast items axe could not decide, resolved by pixel sampling | ${out.contrast.length} items, ${fails.length} fail |\n`;
md += `| Accessibility tree: one h1, no skipped heading levels, no unnamed controls, skip link first | ${out.tree.every((t) => t.h1 === 1 && t.skips === 0 && t.unnamed.length === 0 && t.skipLinkFirst) ? "pass" : "see below"} on ${out.tree.length} compositions |\n`;
md += `| Font performance, throttled (median of 3) | ${out.fonts.map((f) => `${f.app}: FCP ${f.fcp} ms, fonts ${f.fontsEnd} ms, CLS ${f.cls}`).join("; ")} |\n`;
md += `| Responsive sweep, ${SWEEP.length} widths | overflow at ${out.responsive.filter((r) => r.overflow).length} of ${out.responsive.length}; targets under 24 px at ${out.responsive.filter((r) => r.smallTargetCount).length}; h1 below the fold at ${out.responsive.filter((r) => !r.h1AboveFold).length} |\n\n`;
md += `## 1. Contrast review\n\naxe-core reports colour contrast as "needs review" when text sits on a background it cannot compute (gradients, images, overlapping layers, pseudo-elements). Each item was resolved by screenshotting the element's box twice, with its text visible and with its text made transparent. Pixels that change are glyph pixels; the WCAG ratio is computed between the text colour and the background behind every glyph pixel. **Min** is the worst glyph pixel, **P10** the 10th percentile. An item passes only if the worst pixel passes. Compositions are checked at 1440 and 390 px; boards only at 1440 px, the width they are laid out for (at 390 px a board's fixed columns overlap, so axe's 390 px board items are artefacts of the board layout, not of the components).\n\n| Target | Width | Element | Text | Size px | Need | Min | P10 | Result | axe reason |\n| --- | ---: | --- | --- | ---: | ---: | ---: | ---: | --- | --- |\n`;
md += out.contrast.map((c) => `| ${c.target} | ${c.width} | \`${c.selector.slice(0, 48)}\` | ${(c.text || "").replace(/\|/g, "/").slice(0, 28)} | ${c.size} | ${c.need ?? ""} | ${c.min ?? ""} | ${c.p10 ?? ""} | ${c.result} | ${c.reason} |`).join("\n") + "\n\n";
md += `## 2. Accessibility tree walkthrough\n\nA proxy for a screen reader: the Chromium accessibility tree (Playwright ARIA snapshot), the heading outline and the first twelve Tab stops. **It is not a test with VoiceOver, NVDA or TalkBack.** Real screen-reader testing (announcements, rotor and landmark navigation, form error announcements) remains PLANNED and needs a person on macOS, iOS, Windows and Android.\n\n`;
for (const t of out.tree) {
  md += `### ${t.app}\n\n- Landmarks: ${[...new Set(t.landmarks)].join(", ")}\n- h1 count: ${t.h1}; skipped heading levels: ${t.skips}; skip link is the first link: ${t.skipLinkFirst ? "yes" : "no"}\n- Unnamed controls: ${t.unnamed.length ? t.unnamed.map((u) => `\`${u}\``).join(", ") : "none"}\n- Named images: ${t.images.length} (${t.images.slice(0, 4).map((i) => `"${i.slice(0, 60)}"`).join("; ")}${t.images.length > 4 ? "; ..." : ""})\n- Heading outline: ${t.headings.map((h) => `h${h.level} ${h.text}`).join(" / ")}\n- Tab order: ${t.tabOrder.join(" → ")}\n\n`;
}
md += `## 3. Font performance\n\nServed over HTTP with Chromium network emulation at Lighthouse's mobile settings (150 ms round trip, 1.6 Mbps down, 750 kbps up), 4x CPU slowdown, cache disabled, 390 x 844 at DPR 2. All faces use \`font-display: swap\`, so text paints in the fallback first. CLS counts every layout shift, including the swap.\n\n| Composition | FCP ms | LCP ms | Last font byte ms | CLS | Fonts requested |\n| --- | ---: | ---: | ---: | ---: | --- |\n`;
md += out.fonts.map((f) => `| ${f.app} | ${f.fcp} | ${f.lcp} | ${f.fontsEnd} | ${f.cls} | ${f.runs[0].fonts.map((x) => `${x.file} (${(x.bytes / 1024).toFixed(1)} KB)`).join(", ")} |`).join("\n") + "\n\n";
md += `## 4. Responsive sweep\n\nTarget size follows WCAG 2.2 SC 2.5.8: a target passes at 24 x 24 CSS px, or when a 24 px circle centred on it touches no other target (spacing exception); inline links in running text are exempt. "h1 above the fold" means the bottom of the h1 is inside the first viewport.\n\n| Composition | Width | Overflow | Targets under 24 px | Smallest text px | h1 bottom px | h1 above the fold |\n| --- | ---: | --- | --- | ---: | ---: | --- |\n`;
md += out.responsive.map((r) => `| ${r.app} | ${r.width} | ${r.overflow ? "yes" : "no"} | ${r.smallTargetCount ? r.smallTargets.join("; ") : "none"} | ${r.minText} | ${r.h1Bottom} | ${r.h1AboveFold ? "yes" : "no"} |`).join("\n") + "\n";
writeFileSync(join(root, "verification/acceptance.md"), md);
console.log("acceptance written:", out.contrast.length, "contrast items,", fails.length, "fail");
