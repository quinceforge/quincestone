import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSubmissionAttempt, submit } from "../src/lib/submissions";
const network=vi.fn();
const payload={name:"Fixture",email:"fixture@example.invalid",company_site:""};
const reference="cf8a7b61-947b-46f2-ba35-c3a894114770";
const submitFixture=(kind:"contact_messages"|"assessment_requests"|"implementation_applications"="contact_messages")=>submit(kind,payload,"fixture-challenge",reference);
describe("public submission transport (isolated fixture, no hosted requests)",()=>{
  beforeEach(()=>{network.mockReset();vi.stubGlobal("fetch",network);});
  afterEach(()=>{vi.unstubAllGlobals();});
  it("accepts only the exact submitted UUID receipt",async()=>{
    network.mockResolvedValue({ok:true,status:200,json:async()=>({reference})});
    expect(await submitFixture()).toEqual({ok:true,reference});
    expect(network).toHaveBeenCalledWith("/api/public-intake",expect.objectContaining({method:"POST",body:JSON.stringify({kind:"contact_messages",payload,challenge:"fixture-challenge",requestId:reference})}));
  });
  it.each([null,undefined,"","undefined","not-a-reference",42,{}])("does not claim success for %s",async(value)=>{
    network.mockResolvedValue({ok:true,status:200,json:async()=>({reference:value})});
    expect(await submitFixture()).toMatchObject({ok:false,reason:"unconfirmed"});
  });
  it("reports unavailable configuration",async()=>{
    network.mockResolvedValue({ok:false,status:503,json:async()=>({code:"unavailable"})});
    expect(await submitFixture()).toMatchObject({ok:false,reason:"not_configured"});
  });
  it("does not call the network without verification",async()=>{
    expect(await submit("contact_messages",payload)).toMatchObject({ok:false,reason:"not_configured"});
    expect(network).not.toHaveBeenCalled();
  });
  it.each([400,403,429])("handles explicit rejection %s",async(status)=>{
    network.mockResolvedValue({ok:false,status,json:async()=>({code:"rejected"})});
    expect(await submitFixture()).toMatchObject({ok:false,reason:"failed"});
  });
  it("does not auto-retry uncertain network outcomes",async()=>{
    network.mockRejectedValue(new Error("network disconnected"));
    expect(await submitFixture()).toMatchObject({ok:false,reason:"unconfirmed"});
    expect(network).toHaveBeenCalledTimes(1);
  });
  it("retains an identical in-memory request key and changes it for changed data",()=>{
    const attempt=createSubmissionAttempt();
    const first=attempt("contact_messages",payload);
    expect(attempt("contact_messages",payload)).toBe(first);
    expect(attempt("contact_messages",{...payload,name:"New fixture"})).not.toBe(first);
  });
  it("passes nested assessment payload",async()=>{
    const assessment={version:1,answers:{outcome:"clearer enquiry routing"},report:{status:"human_review",score:20,flags:[],priority:"foundational",recommendation:"Review intake"}};
    network.mockResolvedValue({ok:true,status:200,json:async()=>({reference})});
    await submit("assessment_requests",{...payload,assessment},"fixture-challenge",reference);
    expect(JSON.parse(network.mock.calls[0][1].body).payload.assessment).toEqual(assessment);
  });
});
