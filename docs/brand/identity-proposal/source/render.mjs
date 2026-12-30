// node render.mjs in.html out.png [width] [dpr]  |  node render.mjs --svg in.svg out.png size
import { chromium } from "playwright";
import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
if (args[0] === "--svg") {
  const [, input, output, size] = args;
  const r = new Resvg(fs.readFileSync(input), { fitTo: { mode: "width", value: Number(size) }, background: "rgba(0,0,0,0)" });
  fs.writeFileSync(output, r.render().asPng());
} else if (args[0] === "--batch") {
  // --batch jobs.json : [{in,out,size}] svg rasterization
  for (const j of JSON.parse(fs.readFileSync(args[1], "utf8"))) {
    const r = new Resvg(fs.readFileSync(j.in), { fitTo: { mode: "width", value: j.size }, background: "rgba(0,0,0,0)", shapeRendering: 2 });
    fs.mkdirSync(path.dirname(j.out), { recursive: true });
    fs.writeFileSync(j.out, r.render().asPng());
  }
} else {
  const [input, output, width = "1600", dpr = "2"] = args;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Number(width), height: 900 }, deviceScaleFactor: Number(dpr) });
  await page.goto("file://" + path.resolve(input));
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: output, fullPage: true });
  await browser.close();
}
