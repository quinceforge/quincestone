import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const assetDir = resolve(root, "packages/ui/brand-assets");
const {
  palette: { black, white, titanium, platinum },
  emblem, emblemMicro, emblemSize, lettering, wordmarkViewBox,
  wordmarkEmblemTransform, wordmarkLetteringTransform,
} = JSON.parse(readFileSync(resolve(root, "packages/ui/src/brand-geometry.json"), "utf8"));

const paths = (drawing) => drawing.map((d) => `<path d="${d}"/>`).join("");
const group = (drawing, transform) =>
  `<g${transform ? ` transform="${transform}"` : ""}>${paths(drawing)}</g>`;
const lockup = `<g>${group(emblem, wordmarkEmblemTransform)}${group(lettering, wordmarkLetteringTransform)}</g>`;
const svg = (viewBox, body, fill = white) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="Quincestone" fill="${fill}" fill-rule="nonzero">${body}</svg>\n`;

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

function icon(inset, background = black, foreground = platinum, drawing = emblem) {
  const scale = (137 - 2 * inset) / emblemSize;
  return svg("0 0 137 137", `<rect width="137" height="137" fill="${background}"/>${group(drawing, `translate(${inset} ${inset}) scale(${scale})`)}`, foreground);
}

const palette = { white, black, titanium, platinum };
for (const [variant, fill] of Object.entries(palette)) {
  writeAsset(`emblem-${variant}.svg`, svg(`0 0 ${emblemSize} ${emblemSize}`, group(emblem), fill));
  writeAsset(`wordmark-${variant}.svg`, svg(wordmarkViewBox, lockup, fill));
}
writeAsset("favicon.svg", icon(10, black, platinum, emblemMicro));
writeAsset("favicon-titanium.svg", icon(10, titanium, platinum, emblemMicro));
writeAsset("favicon-platinum.svg", icon(10, platinum, black, emblemMicro));
writeAsset("app-icon.svg", icon(25));
writeAsset("app-icon-maskable.svg", icon(31.5));
writeAsset("app-icon-black.svg", icon(25, black, platinum));
writeAsset("app-icon-titanium.svg", icon(25, titanium, platinum));
writeAsset("app-icon-platinum.svg", icon(25, platinum, black));
writeAsset("social-card.svg", svg("0 0 1200 630", `<rect width="1200" height="630" fill="${black}"/><g transform="translate(120 210) scale(3.9)">${lockup}</g><text x="124" y="430" font-family="sans-serif" font-size="39">Intent into outcomes.</text>`));

for (const variant of Object.keys(palette)) {
  raster(`emblem-${variant}.svg`, `emblem-${variant}.png`, 1024);
  raster(`wordmark-${variant}.svg`, `wordmark-${variant}.png`, 1770);
}
for (const variant of ["black", "titanium", "platinum"]) {
  for (const size of [180, 192, 512, 1024]) {
    raster(`app-icon-${variant}.svg`, `app-icon-${variant}-${size}.png`, size);
  }
}
raster("app-icon.svg", "apple-touch-icon.png", 180);
raster("app-icon.svg", "icon-192.png", 192);
raster("app-icon.svg", "icon-512.png", 512);
raster("app-icon-maskable.svg", "icon-maskable-512.png", 512);
raster("app-icon-maskable.svg", "profile-1024.png", 1024);
raster("social-card.svg", "social-card.png", 1200);
const faviconSizes = [16, 32, 48, 64];
const faviconTempDir = mkdtempSync(join(tmpdir(), "quincestone-favicon-"));
try {
  for (const name of ["favicon", "favicon-titanium", "favicon-platinum"]) {
    const faviconSources = faviconSizes.map((size) => {
      const destination = join(faviconTempDir, `${name}-${size}.png`);
      execFileSync("inkscape", [
        resolve(assetDir, `${name}.svg`), `--export-filename=${destination}`, `--export-width=${size}`,
      ], { stdio: ["ignore", "ignore", "pipe"] });
      return destination;
    });
    execFileSync("magick", [...faviconSources, resolve(assetDir, `${name}.ico`)]);
  }
} finally {
  rmSync(faviconTempDir, { force: true, recursive: true });
}

const applicationIcon = {
  web: "black", shop: "platinum", account: "titanium",
  admin: "titanium", app: "titanium", deals: "black",
};
for (const [app, variant] of Object.entries(applicationIcon)) {
  const favicon = variant === "black" ? "favicon" : `favicon-${variant}`;
  const appleIcon = `app-icon-${variant}-180.png`;
  if (app === "web" || app === "shop") {
    const directory = `apps/${app}/public`;
    copy(`${favicon}.svg`, `${directory}/favicon.svg`, `${directory}/quincestone-mark.svg`);
    copy(`${favicon}.ico`, `${directory}/favicon.ico`);
    copy(appleIcon, `${directory}/apple-touch-icon.png`);
    copy("wordmark-black.svg", `${directory}/quincestone-logo.svg`);
  } else {
    const directory = `apps/${app}/src/app`;
    copy(`${favicon}.svg`, `${directory}/icon.svg`);
    copy(`${favicon}.ico`, `${directory}/favicon.ico`);
    copy(appleIcon, `${directory}/apple-icon.png`);
  }
}
for (const icon of ["icon-192.png", "icon-512.png", "icon-maskable-512.png"]) {
  copy(icon, `apps/web/public/${icon}`);
}
copy("social-card.svg", "apps/web/public/og/quincestone.svg");
copy("social-card.png", "apps/web/public/og/quincestone.png");
