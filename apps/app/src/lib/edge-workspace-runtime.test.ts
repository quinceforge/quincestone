import { afterEach, describe, expect, it, vi } from "vitest";
import { forwardWorkspaceEdge, readWorkspaceIntake, validEdgeIdempotencyKey } from "./edge-workspace-runtime";

const input = {
  baseUrl: "https://supabase.example.invalid", anonKey: "fixture-public-key",
  accessToken: "fixture-session-token", workspaceId: "selected-workspace", message: "Customer request",
  idempotencyKey: "request-key-0001", customerId: "customer-id",
};
afterEach(() => vi.unstubAllGlobals());

describe("Edge runtime transport", () => {
  it("forwards the same authorized workspace, customer and idempotency key with bounded no-cache transport", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ duplicate: true, interaction: { id: "interaction", trace_id: "trace", status: "completed" } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await forwardWorkspaceEdge(input);
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe("https://supabase.example.invalid/functions/v1/edge-workspace");
    expect(JSON.parse(request.body)).toEqual({
      workspace_id: input.workspaceId, message: input.message, idempotency_key: input.idempotencyKey, customer_id: input.customerId,
    });
    expect(request.cache).toBe("no-store");
    expect(request.signal).toBeInstanceOf(AbortSignal);
  });
  it("forwards named customer intake without a separate customer ID", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      duplicate: true, interaction: { id: "interaction", trace_id: "trace", status: "completed", customer_id: "customer-id" },
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const base = { ...input, customerId: undefined };
    const customer = { full_name: "QA Customer", email: "qa@example.invalid" };
    expect((await forwardWorkspaceEdge({ ...base, customer })).status).toBe(200);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      workspace_id: input.workspaceId, message: input.message, idempotency_key: input.idempotencyKey, customer,
    });
  });
  it("does not confirm a named intake without a persisted customer ID", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      duplicate: true, interaction: { id: "interaction", trace_id: "trace", status: "completed" },
    }), { status: 200 })));
    const base = { ...input, customerId: undefined };
    expect((await forwardWorkspaceEdge({ ...base, customer: { full_name: "QA Customer", email: "qa@example.invalid" } })).status).toBe(502);
  });
  it("retries a recoverable intake using the identical workspace, customer and request key", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: "interaction_in_progress" } }), {
        status: 409, headers: { "retry-after": "10" },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        duplicate: true, interaction: { id: "interaction", trace_id: "trace", status: "qualified", customer_id: input.customerId },
      }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const first = await forwardWorkspaceEdge(input);
    expect(first.status).toBe(409);
    expect(first.headers.get("retry-after")).toBe("10");
    const second = await forwardWorkspaceEdge(input);
    expect(second.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const requests = fetchMock.mock.calls.map(([, request]) => JSON.parse(request.body));
    expect(requests[0]).toEqual(requests[1]);
    expect(requests[1]).toMatchObject({
      workspace_id: input.workspaceId,
      customer_id: input.customerId,
      idempotency_key: input.idempotencyKey,
    });
  });
  it("preserves structured upstream failure status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: "interaction_in_progress" } }), { status: 409, headers: { "retry-after": "10" } })));
    const response = await forwardWorkspaceEdge(input);
    expect(response.status).toBe(409);
    expect(response.headers.get("retry-after")).toBe("10");
  });
  it("does not forward internal error details or extra upstream fields", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: { code: "runtime_failure", message: "internal fixture detail", stack: "fixture stack" },
      debug: "fixture diagnostic",
    }), { status: 500 })));
    const response = await forwardWorkspaceEdge(input);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: { code: "runtime_failure", message: "The intelligence runtime could not complete this request." },
    });
  });
  it.each(["unrecognized_error", "constructor", "invalid_message"])("fails closed for unknown or status-mismatched upstream code (%s)", async code => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: { code, message: "internal fixture detail" },
    }), { status: 500 })));
    const response = await forwardWorkspaceEdge(input);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      error: { code: "invalid_runtime_response", message: "The intelligence runtime could not confirm intake. Retry the same request." },
    });
  });
  it.each(["not JSON", "null", "[]", "{}", '{"duplicate":true}'])("never returns success for malformed upstream output (%s)", async body => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, { status: 200 })));
    expect((await forwardWorkspaceEdge(input)).status).toBe(502);
  });
  it("reports unavailability on a network or timeout error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("fixture failure")));
    const response = await forwardWorkspaceEdge(input);
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: { code: "runtime_unavailable" } });
  });
  it.each(["", "short", "x".repeat(201), null, 123])("rejects malformed idempotency keys (%j)", value => {
    expect(validEdgeIdempotencyKey(value)).toBe(false);
  });
  it("accepts bounded valid keys", () => {
    expect(validEdgeIdempotencyKey("x".repeat(16))).toBe(true);
    expect(validEdgeIdempotencyKey("x".repeat(200))).toBe(true);
  });
});


const request = (body: string, headers: Record<string,string> = {}, query = "workspace=business-b") =>
  new Request("https://app.quincestone.com/api/edge/run?" + query, { method: "POST", body,
    headers: { "content-type": "application/json", origin: "https://app.quincestone.com", ...headers } });

describe("workspace mutation request boundary", () => {
  it("parses only a selected same-origin JSON object", async () => {
    expect(await readWorkspaceIntake(request('{"message":"request"}'))).toEqual({ ok: true, input: { message: "request" }, workspace: "business-b" });
  });
  it.each([
    [{ origin: "https://other.quincestone.com" }, 403],
    [{ "sec-fetch-site": "same-site" }, 403],
    [{ origin: "null" }, 403],
    [{ "content-type": "text/plain" }, 415],
    [{ "content-length": "16385" }, 413],
  ] as [Record<string,string>,number][])("rejects unsafe request metadata before parsing (%j)", async (headers,status) => {
    const parsed = await readWorkspaceIntake(request('{"message":"request"}',headers));
    if (parsed.ok) throw new Error("Untrusted request accepted");
    expect(parsed.response.status).toBe(status);
  });
  it.each(["", "null", "[]", "{", '"' + "x".repeat(16400) + '"'])("rejects malformed or oversized streamed body", async body => {
    const parsed = await readWorkspaceIntake(request(body));
    if (parsed.ok) throw new Error("Invalid body accepted");
    expect([400,413]).toContain(parsed.response.status);
  });
  it("rejects duplicate workspace selectors", async () => {
    const parsed = await readWorkspaceIntake(request('{"message":"request"}',{},"workspace=business-a&workspace=business-b"));
    if (parsed.ok) throw new Error("Ambiguous selection accepted");
    expect(parsed.response.status).toBe(400);
  });
});
