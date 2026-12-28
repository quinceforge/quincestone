import { test } from "node:test";
import assert from "node:assert/strict";
import { handle } from "./handler.mjs";
const request = (path, method = "GET") => handle(new Request("https://api.quincestone.com"+path,{method}));
test("health is liveness only", async () => {
  const response = request("/v1/health");
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{status:"ok"});
  assert.equal(response.headers.get("cache-control"),"no-store");
  assert.notEqual(response.headers.get("x-request-id"),request("/v1/health").headers.get("x-request-id"));
});
test("versioned contract", async () => {
  const response = request("/v1/openapi.json");
  assert.equal(response.status,200);
  assert.equal((await response.json()).openapi,"3.1.0");
});
test("unknown and unversioned routes rejected", () => {
  for(const path of ["/","/health","/v2/health","/v1/admin"]) assert.equal(request(path).status,404);
});
test("unsupported methods rejected", () => {
  for(const method of ["POST","PUT","DELETE","PATCH","HEAD","OPTIONS"]) {
    const response = request("/v1/health",method);
    assert.equal(response.status,405);
    assert.equal(response.headers.get("allow"),"GET");
  }
});
