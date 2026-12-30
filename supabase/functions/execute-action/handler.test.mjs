import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarEventId, classifyExecutionFailure, createExecutorHandler } from "./handler.mjs";

const key = "test-only-service-role-credential";
const id = "01234567-89ab-4cde-8fab-0123456789ab";
function fixture(configuredKey = key, failure = false) {
  const calls = [];
  const handler = createExecutorHandler({
    getServiceRoleKey: () => configuredKey,
    execute: async (value) => {
      calls.push(value);
      if (failure) throw new Error("private database error");
      return { id: value };
    },
  });
  return { calls, handler };
}
function request(headers = {}, body = JSON.stringify({ actionExecutionId: id }), method = "POST") {
  return new Request("https://executor.invalid", { method, headers, ...(method === "POST" ? { body } : {}) });
}
for (const [label, headers] of [
  ["missing bearer", {}],
  ["ordinary user JWT", { authorization: "Bearer user.jwt.token" }],
  ["publishable key", { authorization: "Bearer sb_publishable_test" }],
  ["apikey only", { apikey: key }],
  ["wrong same-length key", { authorization: "Bearer " + key.slice(0, -1) + "X" }],
  ["forged role claim", { authorization: "Bearer unsigned.service_role.claim" }],
]) {
  test(label + " is denied before parsing or execution", async () => {
    const { handler, calls } = fixture();
    const result = await handler(request(headers, "not-json"));
    assert.equal(result.status, 403);
    assert.deepEqual(calls, []);
  });
}
test("missing configuration fails closed", async () => {
  for (const value of ["", " "]) {
    const { handler, calls } = fixture(value);
    assert.equal((await handler(request({ authorization: "Bearer " + key }))).status, 503);
    assert.deepEqual(calls, []);
  }
});
test("trusted caller executes exactly once", async () => {
  const { handler, calls } = fixture();
  const result = await handler(request({ authorization: "Bearer " + key }));
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { success: true, execution: { id } });
  assert.deepEqual(calls, [id]);
});
test("trusted malformed requests never execute", async () => {
  const { handler, calls } = fixture();
  for (const body of ["not-json", JSON.stringify({ actionExecutionId: "-".repeat(36) }), "{}"]) {
    assert.equal((await handler(request({ authorization: "Bearer " + key }, body))).status, 400);
  }
  assert.deepEqual(calls, []);
});
test("non-POST never executes", async () => {
  const { handler, calls } = fixture();
  assert.equal((await handler(request({ authorization: "Bearer " + key }, undefined, "GET"))).status, 405);
  assert.deepEqual(calls, []);
});
test("execution failures do not expose internal messages", async () => {
  const { handler, calls } = fixture(key, true);
  const result = await handler(request({ authorization: "Bearer " + key }));
  assert.equal(result.status, 500);
  assert.deepEqual(await result.json(), { success: false, error: "Execution failed." });
  assert.deepEqual(calls, [id]);
});

test("provider success followed by persistence failure is unknown, never retryable", () => {
  assert.deepEqual(classifyExecutionFailure("EXECUTION_PERSISTENCE_FAILED", true, "event-1"), { status: "unknown", retryable: false, reconciliation: true });
});
test("ambiguous provider request errors require reconciliation", () => {
  for (const code of ["AbortError", "fetch failed", "Unexpected end of JSON input", "GOOGLE_UNAVAILABLE"]) {
    assert.deepEqual(classifyExecutionFailure(code, true, null), { status: "unknown", retryable: false, reconciliation: true });
  }
});
test("definitive auth and quota errors retain the retryable contract", () => {
  for (const code of ["GOOGLE_AUTH_FAILED", "GOOGLE_RATE_LIMITED"]) {
    assert.deepEqual(classifyExecutionFailure(code, true, null), { status: "retryable", retryable: true, reconciliation: false });
  }
});
test("pre-dispatch invalid parameters remain failed", () => {
  assert.deepEqual(classifyExecutionFailure("INVALID_ACTION_PARAMETERS", false, null), { status: "failed", retryable: false, reconciliation: false });
});

import { withRequestDeadline } from "./deadline.mjs";

test("deadline remains active through response consumption", async () => {
  let observed;
  await assert.rejects(withRequestDeadline(async (signal) => {
    observed = signal;
    await Promise.resolve(); // simulated response headers
    return new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
  }, 10), { name: "AbortError" });
  assert.equal(observed.aborted, true);
});

test("successful consumption returns the value and clears the deadline", async () => {
  let observed;
  const result = await withRequestDeadline(async (signal) => {
    observed = signal;
    return { id: "event-1" };
  }, 10);
  assert.deepEqual(result, { id: "event-1" });
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(observed.aborted, false);
});

test("original failure is preserved and deadline cleared", async () => {
  let observed;
  const failure = new Error("provider rejected");
  await assert.rejects(withRequestDeadline(async (signal) => {
    observed = signal;
    throw failure;
  }, 10), err => err === failure);
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(observed.aborted, false);
});

test("stable provider ID matches Calendar constraints and execution identity", () => {
  const expected = "qs0123456789ab4cde8fab0123456789ab";
  assert.equal(calendarEventId(id), expected);
  assert.equal(calendarEventId(id.toUpperCase()), expected);
  assert.match(expected, /^[0-9a-v]{5,1024}$/);
  assert.notEqual(calendarEventId("01234567-89ab-4cde-8fab-0123456789ac"), expected);
  for (const invalid of [null, "", "not-a-uuid", "-".repeat(36)]) {
    assert.throws(() => calendarEventId(invalid), /INVALID_EXECUTION_ID/);
  }
});

test("provider reference mismatch and ambiguous dispatch are never retried", () => {
  for (const code of ["PROVIDER_REFERENCE_MISMATCH", "GOOGLE_UNAVAILABLE", "AbortError"]) {
    assert.deepEqual(classifyExecutionFailure(code, true, null), { status: "unknown", retryable: false, reconciliation: true });
  }
  assert.deepEqual(classifyExecutionFailure("PROVIDER_REFERENCE_MISMATCH", true, "unexpected-id"), { status: "unknown", retryable: false, reconciliation: true });
});
test("pre-dispatch auth failure is retryable without reconciliation", () => {
  assert.deepEqual(classifyExecutionFailure("GOOGLE_AUTH_FAILED", false, null), { status: "retryable", retryable: true, reconciliation: false });
});
