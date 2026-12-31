// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { handlePublicIntake } from "../api/public-intake";
const ref="cf8a7b61-947b-46f2-ba35-c3a894114770";
const origin="https://fixture.example.invalid";
const env={QUINCESTONE_INTAKE_ENABLED:"true",QUINCESTONE_INTAKE_ORIGIN:origin,QUINCESTONE_INTAKE_SUPABASE_URL:"https://fixture.supabase.co",QUINCESTONE_INTAKE_SERVICE_ROLE_KEY:"fixture-role",QUINCESTONE_INTAKE_TURNSTILE_SECRET:"fixture-verifier",QUINCESTONE_INTAKE_QUOTA_SECRET:"fixture-only-quota-secret-not-an-actual-key"};
const input={method:"POST",headers:{origin,"content-type":"application/json"},body:{requestId:ref,challenge:"fixture-challenge",kind:"contact_messages",payload:{name:"Fixture",email:"fixture@example.invalid",message:"Synthetic enquiry",company_site:""}}};
const reply=(data:unknown,ok=true)=>({ok,json:async()=>data});
const verified=()=>reply({success:true,hostname:"fixture.example.invalid",action:"public_intake"});
describe("public intake gateway, isolated transport",()=>{
  it("fails closed with disabled or missing configuration",async()=>{const f=vi.fn();expect((await handlePublicIntake(input,{},f)).status).toBe(503);expect(f).not.toHaveBeenCalled();});
  it("rejects foreign origin before any upstream call",async()=>{const f=vi.fn();expect((await handlePublicIntake({...input,headers:{...input.headers,origin:"https://wrong.invalid"}},env,f)).status).toBe(403);expect(f).not.toHaveBeenCalled();});
  it("rejects oversized bodies independently of content length",async()=>{const f=vi.fn();expect((await handlePublicIntake({...input,body:"x".repeat(25000)},env,f)).status).toBe(413);expect(f).not.toHaveBeenCalled();});
  it("rejects unknown authority fields",async()=>{const f=vi.fn();expect((await handlePublicIntake({...input,body:{...input.body,payload:{...input.body.payload,assessment_status:"approved"}}},env,f)).status).toBe(400);expect(f).not.toHaveBeenCalled();});
  it.each([{success:false},{success:true,hostname:"wrong.invalid",action:"public_intake"},{success:true,hostname:"fixture.example.invalid",action:"wrong"}])("rejects failed or mismatched challenges",async(bot)=>{const f=vi.fn().mockResolvedValue(reply(bot));expect((await handlePublicIntake(input,env,f)).status).toBe(403);expect(f).toHaveBeenCalledTimes(1);});
  it("blocks missing and exhausted durable quotas",async()=>{for(const quota of [reply(null,false),reply(false)]){const f=vi.fn().mockResolvedValueOnce(verified()).mockResolvedValueOnce(quota);expect([429,503]).toContain((await handlePublicIntake(input,env,f)).status);expect(f).toHaveBeenCalledTimes(2);}});
  it.each(["contact_messages","implementation_applications","assessment_requests"])("validates challenge and quota before %s",async(kind)=>{
    const f=vi.fn().mockResolvedValueOnce(verified()).mockResolvedValueOnce(reply(true)).mockResolvedValueOnce(reply(ref));
    expect(await handlePublicIntake({...input,body:{...input.body,kind}},env,f)).toEqual({status:200,body:{reference:ref}});
    expect(f.mock.calls[0][0]).toContain("turnstile/v0/siteverify");
    expect(f.mock.calls[1][0]).toContain("consume_public_intake_quota");
    expect(JSON.parse(f.mock.calls[1][1].body).target_fingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(f.mock.calls[2][0]).toContain("submit_public_intake_v2");
    expect(JSON.parse(f.mock.calls[2][1].body).request_id).toBe(ref);
  });
  it("does not acknowledge a mismatched receipt",async()=>{const f=vi.fn().mockResolvedValueOnce(verified()).mockResolvedValueOnce(reply(true)).mockResolvedValueOnce(reply("wrong"));expect((await handlePublicIntake(input,env,f)).body.code).toBe("unconfirmed");});
  it("does not leak upstream exception or credentials",async()=>{const f=vi.fn().mockRejectedValue(new Error("some private error"));expect(await handlePublicIntake(input,env,f)).toEqual({status:503,body:{code:"unconfirmed"}});});
});
