// Verification for the QVS 4 proposal. Produces verification/{verification.json, verification.md, reduced-motion.json}.
// Checks: horizontal overflow, axe-core (WCAG 2.2 A/AA), keyboard behaviour, focus visibility, reduced motion,
// font loading and payload, raw colour values in component CSS, and symbol joint legibility at small sizes.
import { build } from "esbuild";
import { chromium } from "playwright";
import { Resvg } from "@resvg/resvg-js";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { APPS, prepareSite, renderPages, htmlDoc, site } from "./render.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "verification");
mkdirSync(outDir, { recursive: true });
const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");
const WIDTHS = [320, 390, 834, 1024, 1440, 1920];
const apps = Object.keys(APPS);
const result = { generated: new Date().toISOString(), overflow: [], axe: [], keyboard: [], focus: null, reducedMotion: null, fonts: null, rawColours: null, logo: null };

prepareSite();
await renderPages(apps);

// Hydrated kitchen sink for keyboard tests.
await build({ entryPoints: [join(root, "source/kitchen-sink.tsx")], outfile: join(site, "kitchen-sink.js"), bundle: true, format: "iife", jsx: "automatic", minify: true, define: { "process.env.NODE_ENV": '"production"' }, logLevel: "warning" });
writeFileSync(join(site, "kitchen-sink.html"), htmlDoc({ title: "Keyboard test", theme: "light", body: '<div id="root"></div>', script: "kitchen-sink.js" }));

const browser = await chromium.launch();
const url = (f) => pathToFileURL(join(site, f)).href;

// ------------------------------------------------------------------ overflow
for (const a of apps) for (const w of WIDTHS) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 }, colorScheme: APPS[a].theme });
  await page.goto(url(`${a}.html`));
  await page.evaluate(() => document.fonts.ready);
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const scrollers = [...document.querySelectorAll("*")].filter((el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowX));
    const offenders = [...document.querySelectorAll("body *")].filter((el) => {
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.right <= vw + 0.5) return false;
      if (scrollers.some((s) => s !== el && s.contains(el))) return false;
      // Content clipped by an ancestor that itself fits the viewport (for example a sliced SVG in a frame) cannot overflow.
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (["hidden", "clip"].includes(getComputedStyle(p).overflowX) && p.getBoundingClientRect().right <= vw + 0.5) return false;
      }
      return getComputedStyle(el).visibility !== "hidden";
    }).slice(0, 5).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`);
    return { scrollWidth: document.documentElement.scrollWidth, clientWidth: vw, offenders };
  });
  result.overflow.push({ app: a, width: w, pass: r.scrollWidth <= r.clientWidth && r.offenders.length === 0, ...r });
  await page.close();
}

// ------------------------------------------------------------------ axe
const axeTargets = [...apps.map((a) => ({ name: a, file: `${a}.html`, theme: APPS[a].theme })),
  ...readdirSync(site).filter((f) => f.startsWith("board-") && (f.includes("components") || f.includes("states") || f.includes("i18n"))).map((f) => ({ name: f.replace(".html", ""), file: f, theme: f.includes("dark") ? "dark" : "light" }))];
for (const t of axeTargets) for (const w of [1440, 390]) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 }, colorScheme: t.theme });
  await page.goto(url(t.file));
  await page.evaluate(() => document.fonts.ready);
  await page.addScriptTag({ path: axePath });
  const r = await page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations", "incomplete"] });
    return { violations: res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes[0]?.target?.join(" ") })), incomplete: res.incomplete.map((v) => ({ id: v.id, nodes: v.nodes.length })) };
  });
  result.axe.push({ target: t.name, width: w, ...r });
  await page.close();
}

// ------------------------------------------------------------------ keyboard
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url("kitchen-sink.html"));
  await page.waitForSelector("[data-test=tabs] [role=tab]");
  const check = (name, pass, detail) => result.keyboard.push({ name, pass: !!pass, detail });
  const active = () => page.evaluate(() => { const e = document.activeElement; return { tag: e?.tagName, role: e?.getAttribute("role"), text: e?.textContent?.trim().slice(0, 40), cls: e?.className?.toString() }; });

  await page.keyboard.press("Tab");
  let a = await active();
  check("First Tab reaches the skip link", a.cls.includes("qs-skip-link"), a);
  await page.keyboard.press("Enter");
  a = await page.evaluate(() => document.activeElement?.id);
  check("Skip link moves focus to main", a === "main", a);

  await page.focus("[data-test=tabs] [role=tab][aria-selected=true]");
  await page.keyboard.press("ArrowRight");
  a = await page.evaluate(() => ({ sel: document.querySelector("[data-test=tabs] [aria-selected=true]")?.textContent, foc: document.activeElement?.textContent, panelVisible: [...document.querySelectorAll("[data-test=tabs] [role=tabpanel]")].filter((p) => !p.hidden).map((p) => p.textContent) }));
  check("Tabs: ArrowRight selects and focuses the next tab, shows its panel", a.sel === "Two" && a.foc === "Two" && a.panelVisible[0] === "Panel two", a);
  await page.keyboard.press("End");
  a = await page.evaluate(() => document.activeElement?.textContent);
  check("Tabs: End moves to the last tab", a === "Three", a);
  await page.keyboard.press("ArrowRight");
  a = await page.evaluate(() => document.activeElement?.textContent);
  check("Tabs: ArrowRight wraps to the first tab", a === "One", a);

  await page.focus("[data-test=menu] button[aria-haspopup=menu]");
  await page.keyboard.press("ArrowDown");
  a = await active();
  check("Menu: ArrowDown opens the menu and focuses the first item", a.role === "menuitem" && a.text === "Rename", a);
  await page.keyboard.press("ArrowDown");
  a = await active();
  check("Menu: ArrowDown moves to the next item", a.text === "Duplicate", a);
  await page.keyboard.press("ArrowUp"); await page.keyboard.press("ArrowUp");
  a = await active();
  check("Menu: ArrowUp wraps to the last item", a.text === "Delete", a);
  await page.keyboard.press("Escape");
  a = await page.evaluate(() => ({ expanded: document.querySelector("[data-test=menu] button")?.getAttribute("aria-expanded"), focusIsButton: document.activeElement === document.querySelector("[data-test=menu] button") }));
  check("Menu: Escape closes and returns focus to the button", a.expanded === "false" && a.focusIsButton, a);

  await page.focus("[data-test=open-dialog]");
  await page.keyboard.press("Enter");
  await page.waitForSelector("dialog[open]");
  a = await page.evaluate(() => document.querySelector("dialog[open]")?.contains(document.activeElement));
  check("Dialog: opening moves focus into the dialog", a, a);
  const inside = [];
  for (let i = 0; i < 8; i++) { await page.keyboard.press("Tab"); inside.push(await page.evaluate(() => { const d = document.querySelector("dialog[open]"); const e = document.activeElement; return !e || e === document.body || d.contains(e); })); }
  check("Dialog: Tab never reaches content behind the modal", inside.every(Boolean), inside);
  await page.keyboard.press("Escape");
  a = await page.evaluate(() => ({ open: !!document.querySelector("dialog[open]"), focus: document.activeElement?.getAttribute("data-test") }));
  check("Dialog: Escape closes and returns focus to the opener", !a.open && a.focus === "open-dialog", a);

  await page.focus("[data-test=switch] [role=switch]");
  await page.keyboard.press("Space");
  a = await page.evaluate(() => document.querySelector("[data-test=switch] [role=switch]")?.getAttribute("aria-checked"));
  check("Switch: Space toggles aria-checked", a === "true", a);

  await page.focus("[data-test=table] th:nth-child(2) button");
  await page.keyboard.press("Enter");
  a = await page.evaluate(() => ({ sort: document.querySelector("[data-test=table] th:nth-child(2)")?.getAttribute("aria-sort"), first: document.querySelector("[data-test=table] tbody tr td:nth-child(2)")?.textContent }));
  check("Table: sort button sets aria-sort and reorders rows", a.sort === "ascending" && a.first === "Alpha", a);
  check("No runtime errors on the hydrated page", errors.length === 0, errors);

  // Focus visibility across the whole Tab sequence.
  await page.goto(url("kitchen-sink.html"));
  await page.waitForSelector("[data-test=tabs] [role=tab]");
  const seen = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const f = await page.evaluate(() => {
      const e = document.activeElement; if (!e || e === document.body) return null;
      const s = getComputedStyle(e);
      const outline = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2;
      const ring = s.boxShadow && s.boxShadow !== "none";
      return { el: `${e.tagName.toLowerCase()}${e.getAttribute("role") ? `[role=${e.getAttribute("role")}]` : ""}.${[...e.classList].slice(0, 2).join(".")}`, visible: outline || !!ring, outline: `${s.outlineStyle} ${s.outlineWidth}` };
    });
    if (f) seen.push(f);
  }
  result.focus = { stops: seen.length, invisible: seen.filter((s) => !s.visible), pass: seen.length > 0 && seen.every((s) => s.visible) };
  await page.close();
}

// ------------------------------------------------------------------ reduced motion
{
  const page = await browser.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url("kitchen-sink.html"));
  await page.waitForSelector(".qs-toast");
  const reduce = await page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    const v = (n) => s.getPropertyValue(n).trim();
    return { standard: v("--qs-motion-duration-standard"), slow: v("--qs-motion-duration-slow"), page: v("--qs-motion-duration-page"), distance: v("--qs-motion-distance"), fast: v("--qs-motion-duration-fast"), toastAnimation: getComputedStyle(document.querySelector(".qs-toast")).animationName };
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const normal = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--qs-motion-duration-standard").trim());
  result.reducedMotion = { reduce, normalStandard: normal, pass: reduce.standard === "0ms" && reduce.slow === "0ms" && reduce.page === "0ms" && reduce.distance.startsWith("0") && reduce.toastAnimation === "none" && normal === "200ms" };
  writeFileSync(join(outDir, "reduced-motion.json"), JSON.stringify(result.reducedMotion, null, 2) + "\n");
  await page.close();
}

// ------------------------------------------------------------------ fonts
{
  const files = readdirSync(join(root, "engineering/packages/config/src/fonts")).filter((f) => f.endsWith(".woff2")).map((f) => ({ file: f, bytes: statSync(join(root, "engineering/packages/config/src/fonts", f)).size }));
  const perPage = [];
  for (const a of apps) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const requested = [];
    page.on("request", (r) => { if (r.url().endsWith(".woff2")) requested.push(r.url().split("/").pop()); });
    await page.goto(url(`${a}.html`));
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => `${f.family} ${f.weight}`));
    perPage.push({ app: a, requested: [...new Set(requested)], bytes: [...new Set(requested)].reduce((n, f) => n + (files.find((x) => x.file === f)?.bytes ?? 0), 0), loaded: [...new Set(loaded)] });
    await page.close();
  }
  result.fonts = { files, originalInterVariableWoff2: (process.env.INTER_WOFF2 && existsSync(process.env.INTER_WOFF2) ? statSync(process.env.INTER_WOFF2).size : 352240), perPage, pass: perPage.every((p) => p.loaded.some((l) => l.startsWith('"Inter Variable"') || l.startsWith("Inter Variable"))) };
}
await browser.close();

// ------------------------------------------------------------------ raw colours in CSS
{
  const css = { "components.css": "engineering/packages/ui/src/styles/components.css", "compositions.css": "source/compositions.css", "boards.css": "source/boards/boards.css" };
  const counts = Object.fromEntries(Object.entries(css).map(([k, p]) => {
    const text = readFileSync(join(root, p), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    return [k, { hex: (text.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).length, rgb: (text.match(/\brgba?\(/g) ?? []).length }];
  }));
  result.rawColours = { counts, pass: Object.values(counts).every((c) => c.hex === 0 && c.rgb === 0) };
}

// ------------------------------------------------------------------ logo joint legibility
{
  const mod = await build({ entryPoints: [join(root, "engineering/packages/ui/src/brand/paths.ts")], bundle: true, write: false, format: "esm", platform: "node" });
  const { SYMBOL } = await import("data:text/javascript," + encodeURIComponent(mod.outputFiles[0].text));
  const variants = {
    master: { ...SYMBOL.master, viewBox: SYMBOL.viewBox },
    micro: { ...SYMBOL.micro, viewBox: SYMBOL.viewBox },
    px16: { ...SYMBOL.px16 },
  };
  const selectedFor = (size) => (size < SYMBOL.px16BelowPx ? "px16" : size < SYMBOL.microBelowPx ? "micro" : "master");
  // Connected ink regions at 50% coverage, 4-connected. Two means the stone reads apart from the ring.
  const parts = (alpha, w, h) => {
    const seen = new Uint8Array(w * h); let n = 0;
    for (let i = 0; i < w * h; i++) {
      if (seen[i] || alpha(i) < 128) continue;
      n++; const stack = [i]; seen[i] = 1;
      while (stack.length) {
        const j = stack.pop(), x = j % w, y = (j - x) / w;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, k = ny * w + nx;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[k] && alpha(k) >= 128) { seen[k] = 1; stack.push(k); }
        }
      }
    }
    return n;
  };
  const rows = [];
  for (const dpr of [1, 2]) for (const size of [16, 20, 24, 32, 48]) for (const [name, v] of Object.entries(variants)) {
    const px = size * dpr;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.viewBox}" width="${px}" height="${px}"><path d="${v.ring}"/><path d="${v.stone}"/></svg>`;
    const img = new Resvg(svg, { fitTo: { mode: "width", value: px } }).render();
    const data = img.pixels;
    const n = parts((i) => data[i * 4 + 3], img.width, img.height);
    rows.push({ dpr, size, variant: name, selected: selectedFor(size) === name, parts: n, stoneSeparate: n === 2 });
  }
  result.logo = { rows, pass: rows.filter((r) => r.selected).every((r) => r.stoneSeparate) };
}

// ------------------------------------------------------------------ report
writeFileSync(join(outDir, "verification.json"), JSON.stringify(result, null, 2) + "\n");
const yes = (b) => (b ? "pass" : "FAIL");
const axeViol = result.axe.filter((r) => r.violations.length);
let md = `# Verification evidence (computed)\n\nGenerated by \`source/verify.mjs\` with Playwright ${require("playwright/package.json").version} (Chromium) and axe-core ${require("axe-core/package.json").version}. These are machine results for the proposal compositions and components; they are not production evidence.\n\n`;
md += `| Check | Result | Detail |\n| --- | --- | --- |\n`;
md += `| Horizontal overflow, ${apps.length} compositions × ${WIDTHS.join("/")} px | ${yes(result.overflow.every((o) => o.pass))} | ${result.overflow.filter((o) => !o.pass).length} failing of ${result.overflow.length} |\n`;
md += `| axe-core WCAG 2.2 A/AA, ${axeTargets.length} pages × 1440/390 | ${yes(axeViol.length === 0)} | ${axeViol.reduce((n, r) => n + r.violations.length, 0)} violations; ${result.axe.reduce((n, r) => n + r.incomplete.length, 0)} items need manual review |\n`;
md += `| Keyboard behaviour (${result.keyboard.length} assertions) | ${yes(result.keyboard.every((k) => k.pass))} | ${result.keyboard.filter((k) => !k.pass).map((k) => k.name).join("; ") || "all assertions hold"} |\n`;
md += `| Focus visible at every Tab stop | ${yes(result.focus.pass)} | ${result.focus.stops} stops, ${result.focus.invisible.length} without a visible indicator |\n`;
md += `| Reduced motion | ${yes(result.reducedMotion.pass)} | standard ${result.reducedMotion.reduce.standard}, slow ${result.reducedMotion.reduce.slow}, page ${result.reducedMotion.reduce.page}, toast animation ${result.reducedMotion.reduce.toastAnimation} |\n`;
md += `| Inter loads from self-hosted subsets | ${yes(result.fonts.pass)} | Latin page payload ${(result.fonts.perPage[0].bytes / 1024).toFixed(1)} KB vs ${(result.fonts.originalInterVariableWoff2 / 1024).toFixed(1)} KB unsubset |\n`;
md += `| No raw colour values in component, composition or board CSS | ${yes(result.rawColours.pass)} | ${Object.entries(result.rawColours.counts).map(([k, c]) => `${k}: ${c.hex} hex, ${c.rgb} rgb`).join("; ")} |\n`;
md += `| Symbol stone separate from the ring at the drawing selected for each size | ${yes(result.logo.pass)} | 16 to 48 px at DPR 1 and 2 |\n\n`;
md += `## Keyboard\n\n${result.keyboard.map((k) => `- ${yes(k.pass)}: ${k.name}`).join("\n")}\n\n`;
md += `## axe-core\n\n${axeViol.length ? axeViol.map((r) => `- ${r.target} @ ${r.width}: ${r.violations.map((v) => `${v.id} (${v.impact}, ${v.nodes} nodes, e.g. \`${v.sample}\`)`).join(", ")}`).join("\n") : "No violations."}\n\nItems axe could not decide (manual review, usually colour contrast over layered backgrounds): ${[...new Set(result.axe.flatMap((r) => r.incomplete.map((i) => i.id)))].join(", ") || "none"}.\n\n`;
md += `## Fonts\n\n| File | Bytes |\n| --- | ---: |\n${result.fonts.files.map((f) => `| ${f.file} | ${f.bytes.toLocaleString("en")} |`).join("\n")}\n\nPer page: ${result.fonts.perPage.map((p) => `${p.app} ${p.requested.join(" + ")}`).join("; ")}.\n\n`;
md += `## Symbol joint\n\nConnected ink regions at 50% coverage (4-connected) for each drawing, rendered with resvg. Two regions means the mortar joint stays open and the stone reads apart from the ring. The library selects the 16 px drawing below 20 px, micro below 32 px and master from 32 px.\n\n| DPR | Size | Drawing | Selected | Ink regions | Stone separate |\n| --- | ---: | --- | --- | ---: | --- |\n${result.logo.rows.map((r) => `| ${r.dpr} | ${r.size} | ${r.variant} | ${r.selected ? "yes" : ""} | ${r.parts} | ${r.stoneSeparate ? "yes" : "no"} |`).join("\n")}\n\n`;
md += `## Overflow\n\n${result.overflow.filter((o) => !o.pass).map((o) => `- ${o.app} @ ${o.width}: scrollWidth ${o.scrollWidth}, offenders ${o.offenders.join(", ")}`).join("\n") || "No page scrolls horizontally at any tested width."}\n`;
writeFileSync(join(outDir, "verification.md"), md);
console.log(md.split("\n## ")[0]);
