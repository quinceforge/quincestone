/*
 * Brand edition selected at build time.
 *
 * QVS 3 (packages/config/src/brand.css and the current marks) is production authority and the default.
 * QVS 4 with the Set Stone identity is an integration candidate: it renders only when the build sets
 * QS_BRAND=qvs4. The Set Stone is pending professional trademark clearance and owner approval, so it must
 * not become the default here until both are recorded.
 *
 * `process.env.QS_BRAND` is replaced with a string literal at build time by `withQuincestoneBrand`
 * (Next.js `env`) and `quincestoneBrand()` (Vite `define`), so the unused edition is removed as dead code.
 */
declare const process: { env: { QS_BRAND?: string } };

export type BrandEdition = "qvs3" | "qvs4";

export const brandEdition: BrandEdition = process.env.QS_BRAND === "qvs4" ? "qvs4" : "qvs3";

/** Public URL prefix the build helpers copy QVS 4 fonts and favicons to. Must match build/index.mjs. */
export const QVS4_PUBLIC_BASE = "/_qs/qvs4";

/** Fonts worth preloading: only the Latin Inter subset is needed for first paint of English pages. */
export const qvs4FontPreloads = [`${QVS4_PUBLIC_BASE}/fonts/InterVariable-latin.woff2`] as const;

/**
 * Set Stone favicon set (refinement assets): ICO (16, 32 and 48 entries), SVG with a dark-scheme fill, Apple touch icon.
 * The ICO is declared as 32x32 on purpose: Chromium 149 picks an ICO that declares 16x16 over the SVG, which loses the
 * dark-scheme fill (Forest on a dark tab strip). Browsers without SVG favicon support still read every ICO entry.
 */
export const qvs4Icons = {
  icon: [
    { url: `${QVS4_PUBLIC_BASE}/favicon.ico`, sizes: "32x32" },
    { url: `${QVS4_PUBLIC_BASE}/favicon.svg`, type: "image/svg+xml" },
  ],
  apple: [{ url: `${QVS4_PUBLIC_BASE}/apple-touch-icon.png`, sizes: "180x180" }],
};

/** QVS 4 theme per surface. Light is the QVS 4 default; Admin stays dark permanently (engineering.md step 2). */
export type BrandSurface = "corporate" | "shop" | "account" | "business-os" | "deals" | "admin";
export function qvs4Theme(surface: BrandSurface): "light" | "dark" {
  return surface === "admin" ? "dark" : "light";
}

/**
 * Attributes for the root <html> element. Empty under QVS 3 so default output is unchanged.
 */
export function brandHtmlAttributes(surface: BrandSurface): { "data-qs-theme"?: "light" | "dark"; "data-qs-brand"?: BrandEdition } {
  return brandEdition === "qvs4" ? { "data-qs-theme": qvs4Theme(surface), "data-qs-brand": "qvs4" } : {};
}
