import { test } from "node:test";
import assert from "node:assert/strict";
import { readCatalog } from "./catalog.mjs";
import { handle, contract } from "./handler.mjs";

const env = { SUPABASE_URL:"https://example.invalid", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fixture" };
const url = (query = "") => new URL("https://api.example.invalid/v1/catalog/products"+query);
const row = {id:"p1",slug:"product",name:"Product",collection:"drive",variant_id:"v1",sku:"SKU",price_amount:20500,currency:"USD"};
const fixture = data => async () => Response.json(data);

test("catalogue selects public fields and strips unexpected data", async () => {
  const result = await readCatalog(url("?limit=1&offset=2"),env,async (target, options) => {
    assert.equal(target.pathname,"/rest/v1/commerce_catalog");
    assert.equal(target.searchParams.get("limit"),"1");
    assert.equal(target.searchParams.get("offset"),"2");
    assert.equal(target.searchParams.get("select"),Object.keys(row).join(","));
    assert.equal(options.headers.apikey,env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
    assert.equal(options.redirect,"error");
    return Response.json([{...row,supplier_cost:100}]);
  });
  assert.deepEqual(result,{status:200,body:{items:[row],limit:1,offset:2}});
});
test("invalid pagination never reaches upstream", async () => {
  for (const q of ["?limit=0","?limit=101","?limit=1.5","?limit=1&limit=2","?offset=-1","?offset=10000","?select=*","?offset=0&offset=1"]) {
    let called = false;
    const result = await readCatalog(url(q),env,async()=>{called=true;});
    assert.equal(result.status,400,q);
    assert.equal(called,false,q);
  }
});
test("rejects invalid credentials and insecure origin", async () => {
  for (const config of [{},{...env,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_secret_fixture"},{...env,SUPABASE_URL:"http://example.invalid"}]) {
    let called=false;
    assert.equal((await readCatalog(url(),config,async()=>{called=true;})).status,503);
    assert.equal(called,false);
  }
});
test("invalid monetary values and malformed payloads fail closed", async () => {
  for (const data of [null,{},[{...row,price_amount:1.5}],[{...row,price_amount:-1}],[{...row,price_amount:Number.MAX_SAFE_INTEGER+1}],[{...row,currency:"US"}]]) {
    assert.deepEqual(await readCatalog(url(),env,fixture(data)),{status:503,body:{error:"catalog_unavailable"}});
  }
});
test("empty catalogue is valid; upstream failures are sanitized", async () => {
  assert.deepEqual((await readCatalog(url(),env,fixture([]))).body,{items:[],limit:20,offset:0});
  for(const fetcher of [async()=>new Response("private details",{status:403}),async()=>{throw new Error("private details");}]) {
    assert.deepEqual(await readCatalog(url(),env,fetcher),{status:503,body:{error:"catalog_unavailable"}});
  }
});
test("HTTP contract exposes catalogue and rejects writes", async () => {
  assert.ok(contract.paths["/v1/catalog/products"].get);
  const response = await handle(new Request(url()),u=>readCatalog(u,env,fixture([row])));
  assert.equal(response.status,200);
  assert.equal(response.headers.get("cache-control"),"no-store");
  assert.deepEqual((await response.json()).items,[row]);
  const denied = await handle(new Request(url(),{method:"POST"}),()=>{throw new Error("unexpected");});
  assert.equal(denied.status,405);
});
