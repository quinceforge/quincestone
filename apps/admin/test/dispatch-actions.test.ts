import {afterEach,expect,it,vi} from "vitest";
import {advance} from "../src/app/commerce/dispatch/actions";

const {audit,load}=vi.hoisted(()=>({audit:vi.fn(),load:vi.fn()}));
vi.mock("@/lib/platform-authority",()=>({recordPlatformAudit:audit}));
vi.mock("../src/app/commerce/dispatch/data",()=>({loadWork:load}));
vi.mock("next/navigation",()=>({redirect:(path:string)=>{throw Error(path);}}));

afterEach(()=>{vi.restoreAllMocks();vi.resetAllMocks();});
function setup(){
  const log=vi.spyOn(console,"error").mockImplementation(()=>{});
  const query={update:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),select:vi.fn().mockReturnThis(),
    single:vi.fn().mockResolvedValue({data:{id:"shipment"},error:null})};
  const payment={verified:true,status:"succeeded",amount:900,currency:"USD",provider:"stripe",provider_checkout_session_id:"cs_test_fixture"};
  load.mockResolvedValue({actor:"actor",db:{from:()=>query},claims:[],
    shipment:{id:"shipment",order_id:"order",source:"supplier",status:"required",updated_at:"v1"},
    order:{id:"order",status:"fulfillment_required",updated_at:"o1",paid_at:"t",total_amount:900,currency:"USD",
      commerce_payments:[payment],commerce_refunds:[],commerce_order_items:[]}});
  const form=new FormData();
  for (const [k,v] of Object.entries({id:"shipment",number:"42",confirm:"yes",orderVersion:"o1",version:"v1",next:"reviewing"}))form.set(k,v);
  return {query,form,log};
}
it("requires an intent audit before mutation and redacts provider failures",async()=>{
  const {form,query,log}=setup();
  audit.mockRejectedValueOnce(Error("sensitive body"));
  await expect(advance(form)).rejects.toThrow("error=intent");
  expect(query.update).not.toHaveBeenCalled();
  expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive body");
});
it("rejects stale controls before writing or auditing",async()=>{
  const {form,query}=setup();
  form.set("version","old");
  await expect(advance(form)).rejects.toThrow("error=review");
  expect(query.update).not.toHaveBeenCalled();
  expect(audit).not.toHaveBeenCalled();
});
it("distinguishes failure to confirm the target row from completion-audit failure",async()=>{
  const {form,query}=setup();
  query.single.mockResolvedValueOnce({data:{id:"other"},error:null});
  await expect(advance(form)).rejects.toThrow("error=write");
  expect(audit).toHaveBeenCalledTimes(1);
  audit.mockResolvedValueOnce("intent").mockRejectedValueOnce(Error("audit failed"));
  await expect(advance(form)).rejects.toThrow("error=completion");
  expect(query.eq).toHaveBeenCalledWith("updated_at","v1");
  expect(audit).toHaveBeenCalledTimes(3);
});
