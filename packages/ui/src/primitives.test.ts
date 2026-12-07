import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd(), "../..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("Quincestone shared design foundation", () => {
  it("keeps QVS 3 production authority in brand.css (the default edition)", () => {
    const css = read("packages/config/src/brand.css");
    expect(css).toContain("--qs-bg-canvas: #070908");
    expect(css).toContain("--qs-light-canvas: #F4F5F1");
    expect(css).toContain("--qs-focus-color: #7DFF8A");
    expect(css).toContain('[data-qs-theme="light"]');
    expect(css).toContain("--qs-motion-flow: 0ms");
    expect(css).toContain("--qs-motion-reconcile: 0ms");
  });

  it("keeps shared controls semantic and accessible by default", () => {
    const source = read("packages/ui/src/primitives.tsx");
    const css = read("packages/ui/src/styles/components.css");
    expect(source).toContain('role="alert"');
    expect(source).toContain("aria-invalid");
    expect(source).toContain("aria-describedby");
    expect(source).toContain("qs-status__marker");
    expect(source).toContain("type SurfaceLevel = 0 | 1 | 2 | 3");
    expect(css).toContain("var(--qs-focus-color)");
    expect(css).toContain("prefers-reduced-motion: reduce");
  });

  it("uses no raw colour values in component CSS (tokens only)", () => {
    const css = read("packages/ui/src/styles/components.css").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).toEqual([]);
    expect(css.match(/\brgba?\(/g) ?? []).toEqual([]);
  });

  it("keeps the QVS 3 edition stylesheet free of rules so default output is unchanged", () => {
    const css = read("packages/ui/src/styles/qvs3.css").replace(/\/\*[\s\S]*?\*\//g, "").trim();
    expect(css).toBe("");
  });

  it("marks interactive modules as client modules and keeps brand and icons server-safe", () => {
    for (const file of ["switch", "feedback", "navigation", "data", "overlay"]) {
      expect(read(`packages/ui/src/${file}.tsx`).startsWith('"use client";')).toBe(true);
    }
    for (const file of ["primitives.tsx", "commerce.tsx", "brand/logo.tsx", "icons/icon.tsx", "brand/head.tsx"]) {
      expect(read(`packages/ui/src/${file}`)).not.toContain('"use client"');
    }
  });

  it("never reads credentials, environment or Supabase in components", () => {
    for (const file of ["primitives.tsx", "commerce.tsx", "data.tsx", "feedback.tsx", "navigation.tsx", "overlay.tsx", "switch.tsx", "brand/logo.tsx", "brand/head.tsx", "icons/icon.tsx"]) {
      const source = read(`packages/ui/src/${file}`);
      expect(source).not.toMatch(/process\.env|supabase|service_role|SECRET/i);
    }
  });
});
