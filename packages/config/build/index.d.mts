export type BrandEdition = "qvs3" | "qvs4";
export declare const BRAND_EDITIONS: readonly ["qvs3", "qvs4"];
export declare const BRAND_PUBLIC_DIR: "_qs";
export declare const QVS4_PUBLIC_BASE: "/_qs/qvs4";
export declare function resolveBrandEdition(value?: string): BrandEdition;
export declare function editionAliases(edition: BrandEdition): Record<"@quincestone/config/theme.css" | "@quincestone/ui/styles.css", string>;
export declare function syncBrandPublicAssets(publicDir: string, edition: BrandEdition): string[];
export declare function withQuincestoneBrand<T extends Record<string, any>>(config: T, options?: { publicDir?: string; env?: Record<string, string | undefined> }): T & {
  env: Record<string, string | undefined> & { QS_BRAND: BrandEdition };
  transpilePackages: string[];
  turbopack: { resolveAlias: Record<string, unknown> } & Record<string, unknown>;
  webpack: (config: any, context: any) => any;
};
export declare function quincestoneBrand(options?: { env?: Record<string, string | undefined>; theme?: "light" | "dark" }): {
  name: string;
  enforce: "pre";
  config(): Record<string, unknown>;
  configResolved(resolved: { publicDir?: string }): void;
  transformIndexHtml(html: string): string | { html: string; tags: Array<{ tag: string; attrs?: Record<string, string | boolean>; injectTo?: "head" | "body" | "head-prepend" | "body-prepend" }> };
};
