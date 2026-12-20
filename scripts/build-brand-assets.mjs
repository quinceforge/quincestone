import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const assetDir = resolve(root, "packages/ui/brand-assets");
const {
  palette: { black, white },
  emblem, emblemSize, lettering, wordmarkViewBox,
  wordmarkEmblemTransform, wordmarkLetteringTransform,
} = JSON.parse(readFileSync(resolve(root, "packages/ui/src/brand-geometry.json"), "utf8"));

const paths = (drawing) => drawing.map((d) => `<path d="${d}"/>`).join("");
const group = (drawing, transform) =>
  `<g${transform ? ` transform="${transform}"` : ""}>${paths(drawing)}</g>`;
const lockup = `<g>${group(emblem, wordmarkEmblemTransform)}${group(lettering, wordmarkLetteringTransform)}</g>`;
const svg = (viewBox, body, fill = white) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="Quincestone" fill="${fill}" fill-rule="evenodd">${body}</svg>\n`;

function writeAsset(name, source) {
  mkdirSync(assetDir, { recursive: true });
  writeFileSync(resolve(assetDir, name), source);
}

function raster(source, destination, width) {
  const output = resolve(assetDir, destination);
  execFileSync("inkscape", [
    resolve(assetDir, source), `--export-filename=${output}`, `--export-width=${width}`,
  ], { stdio: ["ignore", "ignore", "pipe"] });
  execFileSync("magick", [output, "-strip", output]);
}

function copy(source, ...destinations) {
  for (const relativePath of destinations) {
    const target = resolve(root, relativePath);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(resolve(assetDir, source), target);
  }
}

function icon(inset) {
  const scale = (137 - 2 * inset) / emblemSize;
  return svg("0 0 137 137", `<rect width="137" height="137" fill="${black}"/>${group(emblem, `translate(${inset} ${inset}) scale(${scale})`)}`);
}

writeAsset("emblem-white.svg", svg(`0 0 ${emblemSize} ${emblemSize}`, group(emblem)));
writeAsset("emblem-black.svg", svg(`0 0 ${emblemSize} ${emblemSize}`, group(emblem), black));
writeAsset("wordmark-white.svg", svg(wordmarkViewBox, lockup));
writeAsset("wordmark-black.svg", svg(wordmarkViewBox, lockup, black));
writeAsset("favicon.svg", icon(13));
writeAsset("app-icon.svg", icon(23));
writeAsset("app-icon-maskable.svg", icon(31.5));
writeAsset("social-card.svg", svg("0 0 1200 630", `<rect width="1200" height="630" fill="${black}"/><g transform="translate(120 240) scale(2.7)">${lockup}</g><text x="124" y="405" font-family="sans-serif" font-size="39">Intent into outcomes.</text>`));

for (const variant of ["white", "black"]) {
  raster(`emblem-${variant}.svg`, `emblem-${variant}.png`, 1024);
  raster(`wordmark-${variant}.svg`, `wordmark-${variant}.png`, 1770);
}
raster("app-icon.svg", "apple-touch-icon.png", 180);
raster("app-icon.svg", "icon-192.png", 192);
raster("app-icon.svg", "icon-512.png", 512);
raster("app-icon-maskable.svg", "icon-maskable-512.png", 512);
raster("app-icon-maskable.svg", "profile-1024.png", 1024);
raster("social-card.svg", "social-card.png", 1200);
const faviconSizes = [16, 32, 48];
const faviconTempDir = mkdtempSync(join(tmpdir(), "quincestone-favicon-"));
try {
  const faviconSources = faviconSizes.map((size) => {
    const destination = join(faviconTempDir, `${size}.png`);
    execFileSync("inkscape", [
      resolve(assetDir, "favicon.svg"), `--export-filename=${destination}`, `--export-width=${size}`,
    ], { stdio: ["ignore", "ignore", "pipe"] });
    return destination;
  });
  execFileSync("magick", [...faviconSources, resolve(assetDir, "favicon.ico")]);
} finally {
  rmSync(faviconTempDir, { force: true, recursive: true });
}

for (const app of ["web", "shop"]) {
  const directory = `apps/${app}/public`;
  for (const icon of ["favicon.svg", "favicon.ico", "apple-touch-icon.png"]) {
    copy(icon, `${directory}/${icon}`);
  }
  copy("favicon.svg", `${directory}/quincestone-mark.svg`);
  copy("wordmark-black.svg", `${directory}/quincestone-logo.svg`);
}
for (const app of ["account", "admin", "app", "deals"]) {
  const directory = `apps/${app}/src/app`;
  copy("favicon.svg", `${directory}/icon.svg`);
  copy("favicon.ico", `${directory}/favicon.ico`);
  copy("apple-touch-icon.png", `${directory}/apple-icon.png`);
}
for (const icon of ["icon-192.png", "icon-512.png", "icon-maskable-512.png"]) {
  copy(icon, `apps/web/public/${icon}`);
}
copy("social-card.svg", "apps/web/public/og/quincestone.svg");
copy("social-card.png", "apps/web/public/og/quincestone.png");
