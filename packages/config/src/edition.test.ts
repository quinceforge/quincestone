import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND_PUBLIC_DIR, QVS4_PUBLIC_BASE as BUILD_BASE, editionAliases, quincestoneBrand, resolveBrandEdition, syncBrandPublicAssets, withQuincestoneBrand } from "../build/index.mjs";
import { QVS4_PUBLIC_BASE, brandEdition, brandHtmlAttributes, qvs4FontPreloads, qvs4Icons } from "./edition";

const root = resolve(process.cwd(), "../..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

function walk(dir: string, out: string[] = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next" || entry === "dist" || entry === "public") continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(css|tsx?|html)$/.test(entry)) out.push(path);
  }
  return out;
}

describe("brand edition selection", () => {
  it("defaults to QVS 3 and accepts only qvs3 or qvs4", () => {
    expect(resolveBrandEdition(undefined)).toBe("qvs3");
    expect(resolveBrandEdition("")).toBe("qvs3");
    expect(resolveBrandEdition("qvs3")).toBe("qvs3");
    expect(resolveBrandEdition("qvs4")).toBe("qvs4");
    expect(() => resolveBrandEdition("QVS4")).toThrow(/QS_BRAND/);
    expect(() => resolveBrandEdition("true")).toThrow(/QS_BRAND/);
  });

  it("is QVS 3 in an unflagged build and adds no html attributes", () => {
    expect(brandEdition).toBe("qvs3");
    expect(brandHtmlAttributes("shop")).toEqual({});
  });

  it("resolves the stable stylesheet entries to QVS 3 files by default", () => {
    expect(editionAliases("qvs3")).toEqual({ "@quincestone/config/theme.css": "@quincestone/config/brand.css", "@quincestone/ui/styles.css": "@quincestone/ui/styles-qvs3.css" });
    expect(editionAliases("qvs4")).toEqual({ "@quincestone/config/theme.css": "@quincestone/config/theme-qvs4.css", "@quincestone/ui/styles.css": "@quincestone/ui/components.css" });
    const config = JSON.parse(read("packages/config/package.json"));
    expect(config.exports["./theme.css"]).toBe("./src/brand.css");
    const ui = JSON.parse(read("packages/ui/package.json"));
    expect(ui.exports["./styles.css"]).toBe(ui.exports["./styles-qvs3.css"]);
  });

  it("keeps the public base in the build helper and the runtime module identical", () => {
    expect(BUILD_BASE).toBe(QVS4_PUBLIC_BASE);
    expect(QVS4_PUBLIC_BASE).toBe(`/${BRAND_PUBLIC_DIR}/qvs4`);
    for (const href of [...qvs4FontPreloads, ...qvs4Icons.icon.map((i) => i.url), ...qvs4Icons.apple.map((i) => i.url)]) expect(href.startsWith(QVS4_PUBLIC_BASE)).toBe(true);
  });
});

describe("public candidate assets", () => {
  it("publishes nothing under QVS 3 and removes stale candidate files", () => {
    const dir = mkdtempSync(join(tmpdir(), "qs-brand-"));
    expect(syncBrandPublicAssets(dir, "qvs4").length).toBeGreaterThan(0);
    expect(syncBrandPublicAssets(dir, "qvs3")).toEqual([]);
    expect(existsSync(join(dir, BRAND_PUBLIC_DIR))).toBe(false);
  });

  it("copies every file the QVS 4 head and fonts.css reference, with the OFL licences", () => {
    const dir = mkdtempSync(join(tmpdir(), "qs-brand-"));
    const written = syncBrandPublicAssets(dir, "qvs4").map((f) => `/${f}`);
    const referenced = [...read("packages/config/src/fonts.css").matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
    expect(referenced.length).toBe(6);
    for (const href of [...referenced, ...qvs4FontPreloads, ...qvs4Icons.icon.map((i) => i.url), ...qvs4Icons.apple.map((i) => i.url)]) expect(written).toContain(href);
    expect(written).toContain(`${QVS4_PUBLIC_BASE}/fonts/Inter-LICENSE.txt`);
    expect(written).toContain(`${QVS4_PUBLIC_BASE}/fonts/JetBrainsMono-LICENSE.txt`);
  });

  it("wraps Next.js config without dropping user settings", () => {
    const dir = mkdtempSync(join(tmpdir(), "qs-brand-"));
    const wrapped = withQuincestoneBrand({ poweredByHeader: false, env: { A: "1" } }, { publicDir: dir, env: {} });
    expect(wrapped.poweredByHeader).toBe(false);
    expect(wrapped.env).toEqual({ A: "1", QS_BRAND: "qvs3" });
    expect(wrapped.turbopack.resolveAlias["@quincestone/config/theme.css"]).toBe("@quincestone/config/brand.css");
    expect(wrapped.transpilePackages).toEqual(["@quincestone/config", "@quincestone/ui"]);
  });

  it("leaves Vite index.html untouched under QVS 3", () => {
    const plugin = quincestoneBrand({ env: {} });
    const html = '<html lang="en"><head><link rel="icon" href="/favicon.ico" sizes="any"/></head></html>';
    expect(plugin.transformIndexHtml(html)).toBe(html);
    const candidate = quincestoneBrand({ env: { QS_BRAND: "qvs4" } }).transformIndexHtml(html);
    expect(typeof candidate === "string" ? candidate : candidate.html).toContain(`${QVS4_PUBLIC_BASE}/favicon.ico`);
  });

  it("never lets the ICO claim 16x16, so Chromium uses the SVG and its dark-scheme fill", () => {
    const ico = qvs4Icons.icon.find((i) => i.url.endsWith(".ico"));
    expect(ico?.sizes).toBe("32x32");
    const candidate = quincestoneBrand({ env: { QS_BRAND: "qvs4" } }).transformIndexHtml('<head><link rel="icon" href="/favicon.ico" sizes="any"/><link rel="icon" href="/favicon.svg" type="image/svg+xml"/></head>');
    const html = typeof candidate === "string" ? candidate : candidate.html;
    expect(html).not.toContain("16x16");
    expect(html.indexOf("favicon.ico")).toBeLessThan(html.indexOf("favicon.svg"));
  });
});

describe("QVS 4 tokens", () => {
  it("define every QVS 3 --qs-* custom property the six apps reference (legacy coverage)", () => {
    const names = (css: string) => new Set([...css.matchAll(/(--qs-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
    const qvs4 = names(read("packages/config/src/tokens.css"));
    const qvs3 = names(read("packages/config/src/brand.css"));
    const files = ["web", "shop", "account", "app", "deals", "admin"].flatMap((app) => walk(resolve(root, "apps", app, "src")));
    const appDefined = new Set(files.flatMap((f) => [...names(readFileSync(f, "utf8"))]));
    const missing = new Set<string>();
    const dangling = new Set<string>();
    for (const f of files) {
      for (const m of readFileSync(f, "utf8").matchAll(/var\((--qs-[a-z0-9-]+)/g)) {
        if (appDefined.has(m[1])) continue;
        if (qvs3.has(m[1]) && !qvs4.has(m[1])) missing.add(m[1]);
        if (!qvs3.has(m[1]) && !qvs4.has(m[1])) dangling.add(m[1]);
      }
    }
    expect([...missing].sort()).toEqual([]);
    // Pre-existing references in apps/web/src/marketing.css that neither edition defines (they fall back to inherited values).
    // Recorded, not fixed here: changing them would change default QVS 3 output. New dangling names fail this test.
    expect([...dangling].sort()).toEqual(["--qs-light-text-secondary", "--qs-type-body-lg", "--qs-type-h2"]);
  });

  it("load fonts with font-display swap and unicode-range subsets", () => {
    const faces = read("packages/config/src/fonts.css").match(/@font-face\s*{[^}]*}/g) ?? [];
    expect(faces.length).toBe(6);
    for (const face of faces) {
      expect(face).toContain("font-display: swap");
      expect(face).toContain("unicode-range:");
      expect(face).toContain('format("woff2")');
    }
  });
});
