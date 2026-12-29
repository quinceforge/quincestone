import { beforeEach, describe, expect, it, vi } from "vitest";
const fixture = vi.hoisted(() => ({ rpc: vi.fn(), configured:true }));
vi.mock("../src/lib/supabase",()=>({get isSupabaseConfigured(){return fixture.configured;},supabase:{rpc:fixture.rpc}}));
import { submit } from "../src/lib/submissions";
const payload={name:"Fixture",email:"fixture@example.invalid",company_site:""};
const reference="cf8a7b61-947b-46f2-ba35-c3a894114770";

describe("public submission transport (isolated fixture, no hosted requests)",()=>{
  beforeEach(()=>{fixture.rpc.mockReset();fixture.configured=true;});
  it("accepts only a confirmed UUID reference",async()=>{
    fixture.rpc.mockResolvedValue({data:reference,error:null});
    expect(await submit("contact_messages",payload)).toEqual({ok:true,reference});
    expect(fixture.rpc).toHaveBeenCalledWith("submit_public_form",{submission_kind:"contact_messages",payload});
  });
  it.each([null,undefined,"","undefined","not-a-reference",42,{}])("does not claim success for %s",async(data)=>{
    fixture.rpc.mockResolvedValue({data,error:null});
    expect(await submit("implementation_applications",payload)).toMatchObject({ok:false,reason:"unconfirmed"});
  });
  it.each(["PGRST202","42883"])("reports unavailable endpoint without direct writes (%s)",async(code)=>{
    fixture.rpc.mockResolvedValue({data:null,error:{code}});
    expect(await submit("assessment_requests",payload)).toMatchObject({ok:false,reason:"not_configured"});
    expect(fixture.rpc).toHaveBeenCalledTimes(1);
  });
  it("retains an uncertain result after a transport exception; never automatically retries",async()=>{
    fixture.rpc.mockRejectedValue(new Error("network disconnected"));
    expect(await submit("contact_messages",payload)).toMatchObject({ok:false,reason:"unconfirmed"});
    expect(fixture.rpc).toHaveBeenCalledTimes(1);
  });
  it("does not call the network for missing configuration",async()=>{
    fixture.configured=false;
    expect(await submit("contact_messages",payload)).toMatchObject({ok:false,reason:"not_configured"});
    expect(fixture.rpc).not.toHaveBeenCalled();
  });
  it("passes structured assessment data rather than a serialized JSON string",async()=>{
    const assessment={version:1,answers:{outcome:"clearer enquiry routing"},report:{status:"human_review",score:20,flags:[],priority:"foundational",recommendation:"Review intake"}};
    fixture.rpc.mockResolvedValue({data:reference,error:null});
    await submit("assessment_requests",{...payload,assessment});
    expect(fixture.rpc).toHaveBeenCalledWith("submit_public_form",{submission_kind:"assessment_requests",payload:{...payload,assessment}});
  });
});
