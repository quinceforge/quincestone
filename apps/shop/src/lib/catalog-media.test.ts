import {describe,it,expect} from "vitest";
import {publicMediaPath,safeImageMime} from "./catalog-media";
describe("catalog media delivery",()=>{
  const product_id="e2000000-0000-4000-8000-000000000001",id="e3000000-0000-4000-8000-000000000001";
  it("accepts only exact product and media path",()=>{expect(publicMediaPath({id,product_id,storage_path:`private/${product_id}/${id}.jpg`},id)).not.toBeNull();expect(publicMediaPath({id,product_id,storage_path:"private/other.jpg"},id)).toBeNull();});
  it("rejects active content",()=>{expect(safeImageMime("image/svg+xml")).toBe(false);expect(safeImageMime("text/html")).toBe(false);expect(safeImageMime("image/webp")).toBe(true);});
});
