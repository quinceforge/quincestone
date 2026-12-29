import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/index.mjs";

async function invoke(url, method = "GET") {
  const headers = {};
  let body;
  const res = {
    statusCode: 200,
    setHeader(name, value) { headers[name.toLowerCase()] = value; },
    end(value) { body = value; },
  };
  await handler({ url, method }, res);
  return { status: res.statusCode, headers, body: body ? JSON.parse(body) : null };
}

test("Vercel function serves health", async () => {
  const r = await invoke("/v1/health");
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { status: "ok" });
});
test("Vercel function serves OpenAPI", async () => {
  const r = await invoke("/v1/openapi.json");
  assert.equal(r.status, 200);
  assert.equal(r.body.openapi, "3.1.0");
});
test("Vercel function rejects unknown routes", async () => {
  assert.equal((await invoke("/not-found")).status, 404);
});
test("Vercel function rejects unsafe URL", async () => {
  assert.equal((await invoke("//evil")).status, 400);
});
test("Vercel function rejects unsupported methods", async () => {
  assert.equal((await invoke("/v1/health", "POST")).status, 405);
});

test("Vercel rewrite preserves health route", async () => {
  const r = await invoke("/api/index?__route=health");
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { status: "ok" });
});
test("Vercel rewrite preserves OpenAPI route", async () => {
  const r = await invoke("/api/index?__route=openapi.json");
  assert.equal(r.status, 200);
  assert.equal(r.body.openapi, "3.1.0");
});
test("Vercel rewrite rejects unknown suffix", async () => {
  const r = await invoke("/api/index?__route=private");
  assert.equal(r.status, 404);
});
test("Vercel rewrite forwards catalogue query", async () => {
  const r = await invoke("/api/index?__route=catalog/products&limit=0");
  assert.equal(r.status, 400);
  assert.equal(r.body.error, "invalid_pagination");
});
