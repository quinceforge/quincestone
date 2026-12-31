import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("Corporate unified account destination", () => {
  const source = ["src/components/Layout.tsx", "src/components/CorporateFooter.tsx"]
    .map(path => readFileSync(resolve(process.cwd(), path), "utf8")).join("\\n");
  it("uses the canonical App host for account entry", () => {
    expect(source).toContain("https://app.quincestone.com/sign-up");
    expect(source).toContain('href="https://app.quincestone.com"');
    expect(source).toContain("https://app.quincestone.com/sign-in");
    expect(source).not.toContain("https://app.quincestone.com/account/orders");
    expect(source).not.toContain("https://app.quincestone.com/account/saved");
  });
  it("does not route visitors to the retired standalone Account host", () => {
    expect(source).not.toContain("account.quincestone.com");
  });
});
