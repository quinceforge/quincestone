// Renders the review compositions: esbuild bundles each page, react-dom/server renders static HTML,
// Playwright captures desktop (1440), tablet (834) and mobile (390) PNGs.
// Usage: node source/render.mjs [app ...]
import { build } from "esbuild";
import { chromium } from "playwright";
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// Build output stays inside docs/design-system/.build (gitignored) so bundles resolve react from the local node_modules.
export const scratch = join(root, ".build");
export const site = join(scratch, "site");
const shots = join(root, "compositions");
export const APPS = {
  web: { title: "Quincestone", theme: "light" },
  shop: { title: "Quincestone Shop", theme: "light" },
  account: { title: "Quincestone Account", theme: "light" },
  "business-os": { title: "Quincestone Business OS", theme: "light" },
  deals: { title: "Quincestone Deals", theme: "light" },
  admin: { title: "Quincestone Admin", theme: "dark" },
};
export const VIEWPORTS = { desktop: { width: 1440, height: 900, dpr: 1 }, tablet: { width: 834, height: 1112, dpr: 1 }, mobile: { width: 390, height: 844, dpr: 2 } };

export function prepareSite() {
  mkdirSync(site, { recursive: true });
  cpSync(join(root, "engineering/packages/config/src/fonts"), join(site, "fonts"), { recursive: true });
  for (const [from, to] of [["engineering/packages/config/src/tokens.css", "tokens.css"], ["engineering/packages/config/src/fonts.css", "fonts.css"], ["engineering/packages/ui/src/styles/components.css", "components.css"], ["source/compositions.css", "compositions.css"], ["source/boards/boards.css", "boards.css"]])
    cpSync(join(root, from), join(site, to));
}

export function htmlDoc({ title, theme, body, script }) {
  return `<!doctype html>
<html lang="en" data-qs-theme="${theme}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="preload" href="fonts/InterVariable-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="fonts.css"><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="components.css"><link rel="stylesheet" href="compositions.css">
</head>
<body>${body}${script ? `<script src="${script}"></script>` : ""}</body>
</html>
`;
}

export async function renderPages(apps) {
  const tmp = scratch;
  await build({
    entryPoints: apps.map((a) => ({ in: join(root, `source/pages/${a}.tsx`), out: a })),
    outdir: tmp, bundle: true, platform: "node", format: "esm", jsx: "automatic", outExtension: { ".js": ".mjs" },
    external: ["react", "react-dom"], logLevel: "warning",
  });
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  for (const a of apps) {
    const mod = await import(pathToFileURL(join(tmp, `${a}.mjs`)).href + `?t=${Date.now()}`);
    const body = renderToStaticMarkup(createElement(mod.default));
    writeFileSync(join(site, `${a}.html`), htmlDoc({ title: APPS[a].title, theme: APPS[a].theme, body }));
  }
}

export async function screenshot(apps, { full = true } = {}) {
  mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch();
  for (const a of apps) for (const [name, vp] of Object.entries(VIEWPORTS)) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr, colorScheme: APPS[a].theme });
    await page.goto(pathToFileURL(join(site, `${a}.html`)).href);
    await page.evaluate(() => document.fonts.ready);
    const file = join(shots, `${a}-${name}.png`);
    await page.screenshot({ path: file, fullPage: full });
    await page.close();
    console.log("wrote", file.replace(root + "/", ""));
  }
  await browser.close();
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const apps = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(APPS);
  prepareSite();
  await renderPages(apps);
  await screenshot(apps);
}
