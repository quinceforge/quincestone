// Renders the review boards in source/boards/boards.tsx to boards/*.png (1440 wide, full page).
import { build } from "esbuild";
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { prepareSite, htmlDoc, site, scratch } from "./render.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "boards");
prepareSite();
await build({ entryPoints: [join(root, "source/boards/boards.tsx")], outfile: join(scratch, "boards.mjs"), bundle: true, platform: "node", format: "esm", jsx: "automatic", external: ["react", "react-dom"], logLevel: "warning" });
const { BOARDS } = await import(pathToFileURL(join(scratch, "boards.mjs")).href + `?t=${Date.now()}`);
const { renderToStaticMarkup } = await import("react-dom/server");
const { createElement } = await import("react");
const only = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
for (const [key, b] of Object.entries(BOARDS)) {
  if (only.length && !only.some((o) => key.startsWith(o))) continue;
  const theme = b.theme ?? "light";
  const body = renderToStaticMarkup(createElement(b.render));
  const html = htmlDoc({ title: `Board: ${b.title}`, theme, body }).replace('<link rel="stylesheet" href="compositions.css">', '<link rel="stylesheet" href="compositions.css"><link rel="stylesheet" href="boards.css">');
  writeFileSync(join(site, `board-${key}.html`), html);
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: theme });
  await page.goto(pathToFileURL(join(site, `board-${key}.html`)).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(outDir, `${key}.png`), fullPage: true });
  await page.close();
  console.log("wrote", `boards/${key}.png`);
}
await browser.close();
