import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
describe("Corporate SEO and domain boundaries", () => {
  const sitemap = read("public/sitemap.xml");
  const app = read("src/App.tsx");
  const html = read("index.html");
  it("only indexes canonical Corporate URLs", () => {
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
    expect(urls.length).toBeGreaterThan(10);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.every(url => url.startsWith("https://www.quincestone.com/"))).toBe(true);
    expect(urls).not.toContain("https://www.quincestone.com/shop");
    expect(urls).not.toContain("https://www.quincestone.com/collections/travel");
  });
  it("uses verified www canonical homepage in HTML and dynamic metadata", () => {
    expect(html).toContain('href="https://www.quincestone.com/"');
    expect(app).toContain('const url = "https://www.quincestone.com/"');
  });
});
