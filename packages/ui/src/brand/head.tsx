import { brandEdition, qvs4FontPreloads } from "@quincestone/config/edition";

/**
 * Root-layout <head> additions for the active brand edition: preloads the Latin Inter subset under QVS 4.
 * Renders nothing under QVS 3, so default output is unchanged. Vite apps get the same preload from quincestoneBrand().
 */
export function BrandHead() {
  if (brandEdition !== "qvs4") return null;
  return <head>{qvs4FontPreloads.map((href) => <link key={href} rel="preload" href={href} as="font" type="font/woff2" crossOrigin="" />)}</head>;
}
