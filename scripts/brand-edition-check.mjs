#!/usr/bin/env node
// Asserts what a built app ships for a brand edition.
//   node scripts/brand-edition-check.mjs <qvs3|qvs4> <app-dir> [<app-dir> ...]
// qvs3 (default production): no Set Stone geometry, no QVS 4 fonts, no candidate public assets and no
// QVS 4 markers in HTML or browser assets. qvs4: the candidate head, favicons, fonts and theme are present.
// Works on Vite (dist/) and Next.js (.next/) output. Exit code 1 on any failure.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const [edition, ...apps] = process.argv.slice(2);
if (!["qvs3", "qvs4"].includes(edition) || apps.length === 0) {
  console.error("usage: brand-edition-check.mjs <qvs3|qvs4> <app-dir> [...]");
  process.exit(2);
}

const root = resolve(import.meta.dirname, "..");
// Every long SVG path in the Set Stone source (symbol drawings, wordmark, lockup descriptors). The first
// 28 characters of each path are enough to identify it in minified output.
const geometry = [...new Set([...readFileSync(join(root, "packages/ui/src/brand/paths.ts"), "utf8").matchAll(/"(M[0-9][^"]{60,})"/g)].map((m) => m[1].slice(0, 28)))];
if (geometry.length < 4) throw new Error("could not read Set Stone geometry markers from packages/ui/src/brand/paths.ts");

const TEXT = /\.(html|js|mjs|cjs|css|rsc|body|json|txt|svg)$/;
function files(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (entry === "cache" || entry === "node_modules") continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) files(path, out);
    else if (TEXT.test(entry) && !entry.endsWith(".map")) out.push(path);
  }
  return out;
}

let failures = 0;
const fail = (app, msg) => { failures++; console.error(`FAIL ${app}: ${msg}`); };
const pass = (app, msg) => console.log(`ok   ${app}: ${msg}`);

for (const appArg of apps) {
  const app = resolve(appArg);
  const name = relative(root, app) || app;
  const vite = existsSync(join(app, "dist", "index.html"));
  const out = vite ? join(app, "dist") : join(app, ".next");
  if (!existsSync(out)) { fail(name, `no build output at ${relative(root, out)}`); continue; }
  const all = files(out);
  // Browser-delivered output: Vite dist, or Next static assets plus prerendered HTML and RSC payloads.
  const browser = vite ? all : all.filter((f) => f.includes(`${join(".next", "static")}`) || /\.(html|rsc)$/.test(f));
  const html = all.filter((f) => f.endsWith(".html") && !f.includes("_global-error") && !f.includes("_not-found"));
  const read = (f) => readFileSync(f, "utf8");
  const containing = (list, needle) => list.filter((f) => read(f).includes(needle)).map((f) => relative(out, f));
  const publicCandidate = join(app, "public", "_qs");

  if (edition === "qvs3") {
    const geo = geometry.flatMap((g) => containing(all, g));
    geo.length ? fail(name, `Set Stone geometry in ${[...new Set(geo)].slice(0, 3).join(", ")}`) : pass(name, "no Set Stone geometry in any output");
    const font = containing(all, "Inter Variable");
    font.length ? fail(name, `QVS 4 font in ${font.slice(0, 3).join(", ")}`) : pass(name, "no QVS 4 font faces");
    const markers = ["_qs/qvs4", "data-qs-brand"].flatMap((m) => containing(browser, m));
    markers.length ? fail(name, `QVS 4 markers in browser output ${[...new Set(markers)].slice(0, 3).join(", ")}`) : pass(name, "no QVS 4 markers in browser output");
    existsSync(publicCandidate) || existsSync(join(out, "_qs")) ? fail(name, "candidate public assets present") : pass(name, "no candidate public assets");
  } else {
    if (html.length === 0) fail(name, "no prerendered HTML to inspect");
    for (const f of html.slice(0, 3)) {
      const doc = read(f);
      const rel = relative(out, f);
      doc.includes('data-qs-brand="qvs4"') ? pass(name, `${rel} declares data-qs-brand`) : fail(name, `${rel} lacks data-qs-brand="qvs4"`);
      /rel="icon" href="\/_qs\/qvs4\/favicon\.svg"/.test(doc) || /href="\/_qs\/qvs4\/favicon\.svg"/.test(doc) ? pass(name, `${rel} links the Set Stone favicon`) : fail(name, `${rel} lacks the Set Stone favicon link`);
      /rel="preload" href="\/_qs\/qvs4\/fonts\/InterVariable-latin\.woff2"/.test(doc) ? pass(name, `${rel} preloads Inter latin`) : fail(name, `${rel} lacks the font preload`);
    }
    containing(browser.filter((f) => f.endsWith(".css")), "Inter Variable").length ? pass(name, "CSS declares Inter Variable") : fail(name, "CSS lacks Inter Variable");
    for (const asset of ["favicon.ico", "favicon.svg", "apple-touch-icon.png", "fonts/InterVariable-latin.woff2", "fonts/Inter-LICENSE.txt", "fonts/JetBrainsMono-LICENSE.txt"]) {
      existsSync(join(publicCandidate, "qvs4", asset)) ? pass(name, `public/_qs/qvs4/${asset}`) : fail(name, `missing public/_qs/qvs4/${asset}`);
    }
  }
}

if (failures) { console.error(`${failures} failure(s)`); process.exit(1); }
