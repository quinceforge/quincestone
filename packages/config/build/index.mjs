// Build-time brand edition helpers for Next.js and Vite. Node only; never imported by browser code.
//
// QS_BRAND unset or "qvs3": production QVS 3 output, unchanged. Nothing QVS 4 is copied, aliased or defined in.
// QS_BRAND=qvs4: the QVS 4 integration candidate (tokens, fonts, components and the Set Stone marks and favicons).
// Any other value fails the build, so a typo can never silently ship either edition.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const configSrc = join(dirname(fileURLToPath(import.meta.url)), "..", "src");

export const BRAND_EDITIONS = /** @type {const} */ (["qvs3", "qvs4"]);
/** Directory (under the app's public dir) owned by these helpers. Removed and rewritten on every build. */
export const BRAND_PUBLIC_DIR = "_qs";
/** Must match QVS4_PUBLIC_BASE in src/edition.ts (asserted by src/edition.test.ts). */
export const QVS4_PUBLIC_BASE = "/_qs/qvs4";

/** @param {string | undefined} value */
export function resolveBrandEdition(value = process.env.QS_BRAND) {
  if (value === undefined || value === "" || value === "qvs3") return "qvs3";
  if (value === "qvs4") return "qvs4";
  throw new Error(`QS_BRAND must be unset, "qvs3" or "qvs4"; received ${JSON.stringify(value)}.`);
}

/**
 * Module aliases that select the edition's stylesheets. Apps always import the two stable entries;
 * the build decides which file they resolve to.
 * @param {"qvs3" | "qvs4"} edition
 */
export function editionAliases(edition) {
  return edition === "qvs4"
    ? { "@quincestone/config/theme.css": "@quincestone/config/theme-qvs4.css", "@quincestone/ui/styles.css": "@quincestone/ui/components.css" }
    : { "@quincestone/config/theme.css": "@quincestone/config/brand.css", "@quincestone/ui/styles.css": "@quincestone/ui/styles-qvs3.css" };
}

/**
 * Copies QVS 4 fonts (with their OFL licences) and the Set Stone favicon set to `<publicDir>/_qs/qvs4/`.
 * Under QVS 3 it removes `<publicDir>/_qs`, so a default build never publishes candidate assets.
 * @param {string} publicDir
 * @param {"qvs3" | "qvs4"} edition
 * @returns {string[]} files written, relative to publicDir
 */
export function syncBrandPublicAssets(publicDir, edition) {
  const owned = join(publicDir, BRAND_PUBLIC_DIR);
  rmSync(owned, { recursive: true, force: true });
  if (edition !== "qvs4") return [];
  const target = join(owned, "qvs4");
  mkdirSync(join(target, "fonts"), { recursive: true });
  cpSync(join(configSrc, "brand-assets", "qvs4"), target, { recursive: true });
  for (const file of readdirSync(join(configSrc, "fonts"))) {
    if (file.endsWith(".woff2") || file.endsWith("LICENSE.txt")) cpSync(join(configSrc, "fonts", file), join(target, "fonts", file));
  }
  const written = [];
  const walk = (dir, rel) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(join(dir, entry.name), `${rel}/${entry.name}`);
      else written.push(`${rel}/${entry.name}`);
    }
  };
  if (existsSync(target)) walk(target, `${BRAND_PUBLIC_DIR}/qvs4`);
  return written.sort();
}

/**
 * Next.js config wrapper. Inlines QS_BRAND, aliases the edition stylesheets for Turbopack and webpack,
 * transpiles the workspace packages and syncs public assets.
 * @template {Record<string, any>} T
 * @param {T} config
 * @param {{ publicDir?: string, env?: Record<string, string | undefined> }} [options]
 * @returns {T}
 */
export function withQuincestoneBrand(config, options = {}) {
  const edition = resolveBrandEdition((options.env ?? process.env).QS_BRAND);
  syncBrandPublicAssets(options.publicDir ?? join(process.cwd(), "public"), edition);
  const aliases = editionAliases(edition);
  const userWebpack = config.webpack;
  return {
    ...config,
    env: { ...config.env, QS_BRAND: edition },
    transpilePackages: [...new Set([...(config.transpilePackages ?? []), "@quincestone/config", "@quincestone/ui"])],
    turbopack: { ...config.turbopack, resolveAlias: { ...config.turbopack?.resolveAlias, ...aliases } },
    webpack(webpackConfig, context) {
      const out = userWebpack ? userWebpack(webpackConfig, context) : webpackConfig;
      out.resolve ??= {};
      out.resolve.alias = { ...out.resolve.alias, ...Object.fromEntries(Object.entries(aliases).map(([k, v]) => [`${k}$`, v])) };
      return out;
    },
  };
}

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Vite plugin with the same contract as withQuincestoneBrand. Under QVS 4 it also points index.html's
 * favicon links at the Set Stone set and preloads the Latin Inter subset; under QVS 3 HTML is untouched.
 * @param {{ env?: Record<string, string | undefined>, theme?: "light" | "dark" }} [options]
 */
export function quincestoneBrand(options = {}) {
  const edition = resolveBrandEdition((options.env ?? process.env).QS_BRAND);
  const aliases = editionAliases(edition);
  return {
    name: "quincestone-brand",
    enforce: "pre",
    config() {
      return {
        define: { "process.env.QS_BRAND": JSON.stringify(edition) },
        resolve: { alias: Object.entries(aliases).map(([find, replacement]) => ({ find: new RegExp(`^${escapeRegExp(find)}$`), replacement })) },
      };
    },
    configResolved(resolved) {
      if (resolved.publicDir) syncBrandPublicAssets(resolved.publicDir, edition);
    },
    transformIndexHtml(html) {
      if (edition !== "qvs4") return html;
      const rewritten = html
        .replace(/<link rel="icon" href="\/favicon\.ico"[^>]*>/, `<link rel="icon" href="${QVS4_PUBLIC_BASE}/favicon.ico" sizes="32x32"/>`)
        .replace(/href="\/favicon\.svg"/, `href="${QVS4_PUBLIC_BASE}/favicon.svg"`)
        .replace(/<link rel="apple-touch-icon" href="\/apple-touch-icon\.png"[^>]*>/, `<link rel="apple-touch-icon" href="${QVS4_PUBLIC_BASE}/apple-touch-icon.png" sizes="180x180"/>`)
        .replace("<html", `<html data-qs-theme="${options.theme ?? "light"}" data-qs-brand="qvs4"`);
      return {
        html: rewritten,
        tags: [{ tag: "link", attrs: { rel: "preload", href: `${QVS4_PUBLIC_BASE}/fonts/InterVariable-latin.woff2`, as: "font", type: "font/woff2", crossorigin: "" }, injectTo: "head-prepend" }],
      };
    },
  };
}
