import {describe,it,expect} from "vitest";
import {matchesImageHeader,isPrivateMediaPath} from "./private-media";
describe("private media boundary",()=>{
  it("validates PNG and rejects mislabeled file",()=>{expect(matchesImageHeader(Uint8Array.from([137,80,78,71,13,10,26,10]),"image/png")).toBe(true);expect(matchesImageHeader(new TextEncoder().encode("<script>"),"image/png")).toBe(false);});
  it.each(["avif", "avis"])("accepts %s as an AVIF compatible brand", (brand) => {
    const header = new TextEncoder().encode(`\0\0\0\x14ftypmif1\0\0\0\0${brand}`);
    expect(matchesImageHeader(header, "image/avif")).toBe(true);
    expect(matchesImageHeader(header.slice(0, 16), "image/avif")).toBe(false);
  });
  it("rejects a HEIF container without an AVIF brand", () => {
    const header = new TextEncoder().encode("\0\0\0\x14ftypmif1\0\0\0\0heic");
    expect(matchesImageHeader(header, "image/avif")).toBe(false);
  });
  it("rejects foreign or traversing object path",()=>{const p="e2000000-0000-4000-8000-000000000001",id="e3000000-0000-4000-8000-000000000001";expect(isPrivateMediaPath(`private/${p}/${id}.png`,p,id)).toBe(true);expect(isPrivateMediaPath(`private/${p}/../${id}.png`,p,id)).toBe(false);});
});
