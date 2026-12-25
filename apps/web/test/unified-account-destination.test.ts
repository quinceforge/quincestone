import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("Corporate unified account destination", () => {
  const source = readFileSync(resolve(process.cwd(), "src/components/Layout.tsx"), "utf8");
  it("uses the canonical App host for account entry", () => {
    expect(source).toContain("https://app.quincestone.com/sign-up");
    expect(source).toContain('href="https://app.quincestone.com"');
  });
  it("does not route visitors to the retired standalone Account host", () => {
    expect(source).not.toContain("account.quincestone.com");
  });
});
