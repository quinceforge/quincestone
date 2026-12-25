import { describe, expect, it } from "vitest";
import { publicEditorial } from "./oss-editorial-contract";
const entry = { slug: "market-research", title: "Research", summary: "A reviewed analysis",
  state: "published" as const, canonicalPath: "/insights/market-research", approvedBy: "editor_1" };
describe("CMS-neutral editorial publication", () => {
  it("projects an approved published entry", () => {
    expect(publicEditorial(entry)).toEqual({ path: "/insights/market-research", title: "Research", summary: "A reviewed analysis" });
  });
  it.each(["draft", "review"] as const)("does not expose %s", state => {
    expect(publicEditorial({...entry, state})).toBeNull();
  });
  it("does not expose unapproved content", () => {
    expect(publicEditorial({...entry, approvedBy: null})).toBeNull();
  });
  it("rejects mismatched canonical paths", () => {
    expect(() => publicEditorial({...entry, canonicalPath: "https://evil.example/"})).toThrow(/canonical/);
  });
});
