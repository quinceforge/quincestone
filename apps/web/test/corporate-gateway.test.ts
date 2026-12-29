import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const home = read("src/pages/CorporateGateway.tsx");
const app = read("src/App.tsx");
const css = read("src/pages/corporate-gateway.css");
describe("institutional gateway release candidate", () => {
  it("uses the new gateway as Corporate home without removing legacy source", () => {
    expect(app).toContain('import { CorporateGateway } from "./pages/CorporateGateway"');
    expect(app).toContain("return <CorporateGateway />");
  });
  it("provides seven purposeful public sections and correct product hosts", () => {
    expect((home.match(/<section\b/g) || []).length).toBe(7);
    expect(home).toContain("https://shop.quincestone.com");
    expect(home).not.toContain("account.quincestone.com");
    expect(home).toContain("Supplier procurement and automated fulfillment capabilities");
  });
  it("has responsive cards and reduced-motion treatment", () => {
    expect(css).toContain("grid-template-columns:repeat(2,minmax(0,1fr))");
    expect(css).toContain("@media(max-width:700px)");
    expect(css).toContain("prefers-reduced-motion:reduce");
  });
});
