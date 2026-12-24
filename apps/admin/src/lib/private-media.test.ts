import {describe,it,expect} from "vitest";
import {matchesImageHeader,isPrivateMediaPath} from "./private-media";
describe("private media boundary",()=>{
  it("validates PNG and rejects mislabeled file",()=>{expect(matchesImageHeader(Uint8Array.from([137,80,78,71,13,10,26,10]),"image/png")).toBe(true);expect(matchesImageHeader(new TextEncoder().encode("<script>"),"image/png")).toBe(false);});
  it("rejects foreign or traversing object path",()=>{const p="e2000000-0000-4000-8000-000000000001",id="e3000000-0000-4000-8000-000000000001";expect(isPrivateMediaPath(`private/${p}/${id}.png`,p,id)).toBe(true);expect(isPrivateMediaPath(`private/${p}/../${id}.png`,p,id)).toBe(false);});
});
