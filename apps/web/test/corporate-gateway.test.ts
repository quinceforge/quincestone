import { createHash } from "node:crypto";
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
  it("provides eight purposeful public sections and correct product hosts", () => {
    expect((home.match(/<section\b/g) || []).length).toBe(8);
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

describe("approved institutional artwork", () => {
  it("preserves every approved original byte-for-byte and excludes the rejected Commerce original", () => {
    const expected = {
      "282.png": "0919b03033470bb933b26933f33f96cc679fa9955bb32132351743cc378a42d4",
      "284.png": "282c5a7c177b4f336aa0ea5d6010565e3361e57c407b754cd1e0ae3e07473d25",
      "285.png": "89e7329ec74b2cc0c8bf75e364912d542822990e028917e8d73791170dab2357",
      "286.png": "5accfac2621b91eda26ddceb2229da021ea7e5b9b0145b5647da67aa9c38a1c4",
    };
    for (const [name, hash] of Object.entries(expected)) {
      expect(createHash("sha256").update(readFileSync(resolve(process.cwd(), "public/visuals", name))).digest("hex")).toBe(hash);
    }
    expect(() => readFileSync(resolve(process.cwd(), "public/visuals/283.png"))).toThrow();
  });
  it("uses editorial images rather than simulated CSS product shapes", () => {
    expect(home).toContain('<EditorialVisual name="hero" eager />');
    expect(home).toContain('<EditorialVisual name="commerce" />');
    expect(home).not.toContain("qs-gateway-material-plane");
    expect(read("src/pages/CorporateDetails.tsx")).toContain('<ApprovedVisual name="edge" eager />');
    expect(read("src/pages/CorporateDetails.tsx")).toContain('<ApprovedVisual name="deals" eager />');
    expect(read("src/pages/CorporatePillars.tsx")).toContain('<ApprovedVisual name="opportunities" eager />');
    expect(read("src/pages/EdgeAssessment.tsx")).toContain('<ApprovedVisual name="assessment" />');
  });
});
