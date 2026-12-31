import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";
import { canWriteOpportunity,listBusinessOpportunities,parseOpportunityAmount,parseOpportunityForm } from "./business-opportunities";
vi.mock("@/lib/account-businesses",()=>({getAuthorizedBusinessBySlug:vi.fn()}));
vi.mock("@/lib/supabase/server",()=>({createClient:vi.fn()}));
const workspace="11111111-1111-4111-8111-111111111111";
const customer="22222222-2222-4222-8222-222222222222";
const request="33333333-3333-4333-8333-333333333333";
beforeEach(()=>{vi.resetAllMocks();vi.stubEnv("QUINCESTONE_OPPORTUNITIES_ENABLED","true");});
afterEach(()=>vi.unstubAllEnvs());
describe("governed opportunity input",()=>{
 it("parses exact minor units and rejects invalid amounts",()=>{
  expect(parseOpportunityAmount("0.01")).toBe(1);expect(parseOpportunityAmount("21474836.47")).toBe(2147483647);
  expect(parseOpportunityAmount("")).toBeNull();
  for(const bad of ["-1","1.001","21474836.48","1e3","NaN"])expect(()=>parseOpportunityAmount(bad)).toThrow();
 });
 it("normalizes validated form and requires a stable request reference",()=>{
  const form=new FormData();for(const [k,v] of Object.entries({customer_id:customer,request_id:request,title:"  Fixture  ",currency:"usd",amount:"12.34"}))form.set(k,v);
  expect(parseOpportunityForm(form)).toEqual({customerId:customer,requestId:request,title:"Fixture",currency:"USD",estimatedAmountMinor:1234});
  form.set("request_id","");expect(()=>parseOpportunityForm(form)).toThrow();
 });
 it("allows only owners and admins to manage records",()=>{
  expect(canWriteOpportunity("owner")).toBe(true);expect(canWriteOpportunity("admin")).toBe(true);expect(canWriteOpportunity("member")).toBe(false);
 });
 it("fails closed while the migration is unverified",async()=>{
  vi.stubEnv("QUINCESTONE_OPPORTUNITIES_ENABLED","");expect(await listBusinessOpportunities("a")).toEqual({status:"disabled"});expect(createClient).not.toHaveBeenCalled();
 });
 it("denies an unauthorized workspace before loading records",async()=>{
  vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue(null);expect(await listBusinessOpportunities("b")).toEqual({status:"denied"});expect(createClient).not.toHaveBeenCalled();
 });
 it("scopes both canonical customers and opportunities to the authorized workspace",async()=>{
  vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue({workspace:{id:workspace,name:"Fixture",slug:"a"},user:{id:"actor"},role:"member"} as Awaited<ReturnType<typeof getAuthorizedBusinessBySlug>>);
  const q={select:vi.fn(),eq:vi.fn(),order:vi.fn(),limit:vi.fn()};
  q.select.mockReturnValue(q);q.eq.mockReturnValue(q);q.order.mockReturnValue(q);q.limit.mockResolvedValue({data:[],count:0,error:null});
  const from=vi.fn().mockReturnValue(q);
  vi.mocked(createClient).mockResolvedValue({from} as unknown as Awaited<ReturnType<typeof createClient>>);
  expect(await listBusinessOpportunities("a")).toMatchObject({status:"ready",canWrite:false,total:0});
  expect(from.mock.calls).toEqual([["business_opportunities"],["customers"]]);expect(q.eq.mock.calls).toEqual([["workspace_id",workspace],["workspace_id",workspace]]);
 });
});
