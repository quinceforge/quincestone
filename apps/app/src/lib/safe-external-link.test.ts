import { describe, expect, it } from "vitest";
import { isSafeLinkUrl } from "./safe-external-link";

describe("safe external link validation (Formbricks MIT)", () => {
  it.each(["https://quincestone.com", "http://example.com", "mailto:hello@example.com", "tel:+123456789"])("allows permitted schemes: %s", url => {
    expect(isSafeLinkUrl(url)).toBe(true);
  });
  it.each(["javascript:alert(1)", "java\tscript:alert(1)", "data:text/html,evil", "vbscript:msgbox(1)", "//example.com", "/relative", ""])("rejects unsafe or relative targets: %s", url => {
    expect(isSafeLinkUrl(url)).toBe(false);
  });
});
