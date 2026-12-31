// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import checkout from "../api/create-checkout";
describe("checkout authority hold",()=>{
  it("never creates Stripe checkout from an opaque assessment ID",async()=>{
    const network=vi.fn();vi.stubGlobal("fetch",network);
    const json=vi.fn();const status=vi.fn(()=>({json}));const setHeader=vi.fn();
    try {await checkout({method:"POST",body:{assessmentReference:"cf8a7b61-947b-46f2-ba35-c3a894114770"}},{status,setHeader});expect(status).toHaveBeenCalledWith(503);expect(network).not.toHaveBeenCalled();}
    finally {vi.unstubAllGlobals();}
  });
});
