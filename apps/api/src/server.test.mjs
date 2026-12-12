import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApiServer } from "./server.mjs";
test("local HTTP transport", async () => {
  const server = createApiServer();
  server.listen(0,"127.0.0.1");
  try {
    await once(server,"listening");
    const base = "http://127.0.0.1:" + server.address().port;
    const health = await fetch(base+"/v1/health");
    assert.equal(health.status,200);
    assert.deepEqual(await health.json(),{status:"ok"});
    assert.equal((await fetch(base+"/v1/openapi.json")).status,200);
    assert.equal((await fetch(base+"/v1/health",{method:"POST"})).status,405);
    assert.equal((await fetch(base+"/unknown")).status,404);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
});
