import { beforeEach,afterEach,describe,expect,it,vi } from "vitest";
import { createOpportunityAction,changeOpportunityAction } from "./actions";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
vi.mock("@/lib/account-businesses",()=>({getAuthorizedBusinessBySlug:vi.fn()}));
vi.mock("@/lib/supabase/server",()=>({createClient:vi.fn()}));
const w="11111111-1111-4111-8111-111111111111", c="22222222-2222-4222-8222-222222222222", r="33333333-3333-4333-8333-333333333333";
const actor={workspace:{id:w,name:"Fixture",slug:"a"},role:"owner",user:{id:"actor"}} as Awaited<ReturnType<typeof getAuthorizedBusinessBySlug>>;
const rpc=vi.fn();
function form(fields:Record<string,string>={}){const f=new FormData();for(const [k,v] of Object.entries({customer_id:c,request_id:r,title:"Fixture",currency:"USD",amount:"12.50",workspace_id:"untrusted",...fields}))f.set(k,v);return f;}
beforeEach(()=>{vi.resetAllMocks();vi.stubEnv("QUINCESTONE_OPPORTUNITIES_ENABLED","true");vi.stubEnv("QUINCESTONE_QDE_APP_ENABLED","true");vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue(actor);rpc.mockResolvedValue({data:r,error:null});vi.mocked(createClient).mockResolvedValue({rpc} as unknown as Awaited<ReturnType<typeof createClient>>);});
afterEach(()=>vi.unstubAllEnvs());
describe("opportunity command boundaries",()=>{
 it("creates only via authorized RPC with the caller-held request reference",async()=>{
  expect(await createOpportunityAction("a",form())).toMatchObject({status:"success"});
  expect(rpc).toHaveBeenCalledWith("qs_create_opportunity",{p_workspace_id:w,p_customer_id:c,p_title:"Fixture",p_currency:"USD",p_amount:1250,p_request_id:r});
 });
 it("rejects member mutation without reaching RPC",async()=>{
  vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue({...actor!,role:"member"});expect(await createOpportunityAction("a",form())).toMatchObject({status:"error"});expect(rpc).not.toHaveBeenCalled();
 });
 it("fails closed on opportunity or Deals activation gates",async()=>{
  vi.stubEnv("QUINCESTONE_OPPORTUNITIES_ENABLED","");expect(await createOpportunityAction("a",form())).toMatchObject({status:"error"});
  vi.stubEnv("QUINCESTONE_OPPORTUNITIES_ENABLED","true");vi.stubEnv("QUINCESTONE_QDE_APP_ENABLED","");
  expect(await changeOpportunityAction("a",r,2,form({command:"proposal"}))).toMatchObject({status:"error"});expect(rpc).not.toHaveBeenCalled();
 });
 it("prepares an atomic draft with the expected opportunity version",async()=>{
  expect(await changeOpportunityAction("a",r,2,form({command:"proposal"}))).toMatchObject({status:"success",message:"Deal draft prepared. Not shared, accepted or paid."});
  expect(rpc).toHaveBeenCalledWith("qs_prepare_opportunity_proposal",{p_workspace_id:w,p_opportunity_id:r,p_expected_version:2});
 });
 it("forbids an unverified won command and rejects malformed receipts",async()=>{
  expect(await changeOpportunityAction("a",r,3,form({command:"won"}))).toMatchObject({status:"error"});expect(rpc).not.toHaveBeenCalled();
  rpc.mockResolvedValue({data:null,error:null});expect(await createOpportunityAction("a",form())).toMatchObject({status:"error"});
 });
});
