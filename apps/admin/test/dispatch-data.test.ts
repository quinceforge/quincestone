import {afterEach,expect,it,vi} from "vitest";
import {loadWork} from "../src/app/commerce/dispatch/data";

const {from,role}=vi.hoisted(()=>({from:vi.fn(),role:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/platform-authority",()=>({requirePlatformRole:role}));
vi.mock("@/lib/commerce",()=>({createCommerceAuthorityClient:()=>({from})}));
const order={id:"o",order_number:42,updated_at:"v1",customer_id:null,paid_at:"t",currency:"USD",total_amount:900,
  status:"fulfillment_required",commerce_refunds:[],commerce_order_items:[{sku:"x",quantity:1}],
  commerce_payments:[{provider:"stripe",amount:900,status:"succeeded",currency:"USD",verified:true,provider_checkout_session_id:"cs_test_fixture"}]};
function setup(row:unknown,shipmentOrder="o"){
  role.mockResolvedValue({user:{id:"admin"}});
  const single=vi.fn().mockResolvedValue({data:{id:"s",status:"required",order_id:shipmentOrder,updated_at:"v"}});
  const maybeSingle=vi.fn().mockResolvedValue({data:row});
  from.mockImplementation((name:string)=>({select:()=>({eq:()=>name==="commerce_returns"?
    {data:[{id:"c",customer_id:"other",order_id:"o",updated_at:"v",status:"requested",reason:"wrong item"}]}:
    {single,maybeSingle}})}));
}
afterEach(()=>vi.resetAllMocks());
it("checks administrator authority before fetching any records",async()=>{
  role.mockRejectedValue(Error("Forbidden"));
  await expect(loadWork("42")).rejects.toThrow("Forbidden");
  expect(role).toHaveBeenCalledWith("admin");
  expect(from).not.toHaveBeenCalled();
});
it("rejects invalid order references and mismatched relation rows",async()=>{
  setup(order,"wrong");
  expect(await loadWork("42x")).toBeNull();
  expect(from).not.toHaveBeenCalled();
  expect(await loadWork("42")).toBeNull();
  setup({...order,commerce_payments:null});
  expect(await loadWork("42")).toBeNull();
  setup(order);
  expect((await loadWork("42"))?.claims).toEqual([]);
});
