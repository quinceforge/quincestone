import { describe, expect, it, vi } from "vitest";
import { MAX_EDGE_BODY_BYTES, normalizeEdgeOrigin, publicEdgeReceipt, readEdgeJson, trustedClientAddress } from "../../../../supabase/functions/_shared/edge-intake";
import { runEdgePipeline, type EdgePipelineInput } from "../../../../supabase/functions/_shared/edge-pipeline";

const request = (bytes: Uint8Array, length?: string) => new Request("https://example.com", {
  method: "POST", body: new ReadableStream({
    start(controller) {
      const split = Math.max(1, bytes.length - 4);
      controller.enqueue(bytes.slice(0, split));
      controller.enqueue(bytes.slice(split));
      controller.close();
    },
  }), ...(length ? { headers: { "content-length": length } } : {}),
  duplex: "half",
} as RequestInit);
const encode = (text: string) => new TextEncoder().encode(text);

describe("Edge intake request boundary", () => {
  it("parses JSON across streamed chunks including UTF-8", async () => {
    const body = { message: "abcdefghij😀" };
    await expect(readEdgeJson(request(encode(JSON.stringify(body))))).resolves.toEqual(body);
  });
  it.each([undefined, "10"])("enforces actual byte length when content-length is %s", async (length) => {
    await expect(readEdgeJson(request(encode(JSON.stringify({ message: "é".repeat(MAX_EDGE_BODY_BYTES) })), length)))
      .rejects.toMatchObject({ code: "request_too_large", status: 413 });
  });
  it("rejects oversized declared bodies and malformed JSON", async () => {
    await expect(readEdgeJson(request(encode("{}"), "8193"))).rejects.toMatchObject({ status: 413 });
    await expect(readEdgeJson(request(encode("{")))).rejects.toMatchObject({ status: 400 });
  });
  it.each(["null", "[]", "true", '"message"'])("requires a JSON object: %s", async (value) => {
    await expect(readEdgeJson(request(encode(value)))).rejects.toMatchObject({ status: 400 });
  });
  it("allows only proper HTTPS origins and local development HTTP", () => {
    expect(normalizeEdgeOrigin("https://business.example")).toBe("https://business.example");
    expect(normalizeEdgeOrigin("http://localhost:3000")).toBe("http://localhost:3000");
    for (const origin of ["http://business.example", "https://business.example/path", "https://business.example?q=x", "https://user@business.example", "null", "ftp://business.example"]) {
      expect(normalizeEdgeOrigin(origin)).toBe("");
    }
  });
  it("exposes a fixed receipt, never internal decision content", () => {
    expect(publicEdgeReceipt("int-1", true)).toEqual({
      received: true, duplicate: true, reference: "int-1", status: "received", message: "Your request was received by the business.",
    });
  });
});

describe("Edge trusted client address", () => {
  const headers = (values: Record<string, string>) => new Headers(values);
  it("reads only the platform-set CF-Connecting-IP", () => {
    expect(trustedClientAddress(headers({ "cf-connecting-ip": "203.0.113.7" }))).toBe("203.0.113.7");
    expect(trustedClientAddress(headers({ "cf-connecting-ip": "2001:DB8::1" }))).toBe("[2001:db8::1]");
  });
  it.each<Record<string, string>>([
    { "x-forwarded-for": "198.51.100.1" },
    { "x-real-ip": "198.51.100.1" },
    { "true-client-ip": "198.51.100.1" },
    { forwarded: "for=198.51.100.1" },
  ])("never derives the address from client-forgeable headers: %j", (values) => {
    expect(trustedClientAddress(headers(values))).toBeNull();
  });
  it.each(["203.0.113.7, 198.51.100.1", "256.1.1.1", "localhost", "", "::ffff:zz"])("rejects malformed values: %s", (value) => {
    expect(trustedClientAddress(headers({ "cf-connecting-ip": value }))).toBeNull();
  });
});

type RpcResult = { data: unknown; error: { code?: string } | null };
const interactionRow = { id: "int-1", customer_id: null as string | null, trace_id: "qn_int-1", status: "escalated", outcome: { status: "ready_for_review" } };
function fixture(overrides: Partial<Record<"edge_intake_receive" | "edge_intake_receive_app" | "edge_intake_receive_customer" | "edge_intake_claim" | "edge_intake_complete", RpcResult>> = {}, failingRead?: string, policies: Array<{ id: string; effect: string; description: string; priority: number }> = [], replayRow = interactionRow) {
  const defaults: Record<string, RpcResult> = {
    edge_intake_receive: { data: [{ interaction_id: "int-1", state: "received", duplicate: false }], error: null },
    edge_intake_receive_app: { data: [{ interaction_id: "int-1", state: "received", duplicate: false }], error: null },
    edge_intake_receive_customer: { data: [{ interaction_id: "int-1", state: "received", duplicate: false, customer_id: "customer-1" }], error: null },
    edge_intake_claim: { data: [{ claim_token: "claim-1", attempt: 1, state: "processing" }], error: null },
    edge_intake_complete: { data: [{ state: "processed", trace_id: "qn_int-1", duplicate: false }], error: null },
    edge_intake_fail: { data: "failed_retryable", error: null },
  };
  const rpc = vi.fn(async (fn: string, args?: Record<string, unknown>) => {
    void args;
    return ({ ...defaults, ...overrides })[fn] ?? { data: null, error: { code: "42883" } };
  });
  const read = (table: string) => table === failingRead ? { data: null, error: { message: "unavailable" } }
    : table === "interactions" ? { data: replayRow, error: null }
    : table === "workspace_business_context" ? { data: null, error: null }
    : table === "policies" ? { data: policies, error: null } : { data: [], error: null };
  // Read-only query builder: any write method is absent and would throw.
  const from = vi.fn((table: string) => {
    const chain: Record<string, unknown> = {};
    for (const method of ["select", "eq", "order", "limit"]) chain[method] = vi.fn(() => chain);
    chain.maybeSingle = vi.fn(async () => read(table));
    chain.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => Promise.resolve(read(table)).then(resolve, reject);
    return chain;
  });
  const input: EdgePipelineInput = {
    admin: { rpc, from }, workspace: { id: "workspace-1", name: "Business" }, source: "edge_installation",
    installationId: "install-1", channelSessionId: "session-0000000001", message: "Request a quote",
    idempotencyKey: "request-key-123456789",
  };
  const called = () => rpc.mock.calls.map(([fn]) => fn);
  return { input, rpc, from, called };
}

describe("Edge recoverable intake pipeline", () => {
  it("receives, claims, decides read-only and completes in one call", async () => {
    const f = fixture();
    await expect(runEdgePipeline(f.input)).resolves.toMatchObject({ duplicate: false, trace: { traceId: "qn_int-1", interactionId: "int-1", executionVersion: "edge-workspace-5" } });
    expect(f.called()).toEqual(["edge_intake_receive", "edge_intake_claim", "edge_intake_complete"]);
    expect(f.rpc.mock.calls[0][1]).toMatchObject({
      target_workspace_id: "workspace-1", target_idempotency_key: "request-key-123456789", target_source: "edge_installation",
      target_installation_id: "install-1", target_channel_session_id: "session-0000000001", target_customer_id: null,
    });
    expect(f.rpc.mock.calls[2][1]).toMatchObject({
      target_interaction_id: "int-1", target_claim_token: "claim-1", target_interaction_status: "escalated",
      target_trace: { execution_version: "edge-workspace-5" }, target_review: { priority: "normal" },
    });
  });
  it("enforces the system-default review policy for otherwise qualified service requests", async () => {
    const f = fixture();
    await expect(runEdgePipeline({ ...f.input, message: "Please repair the equipment" })).resolves.toMatchObject({
      duplicate: false, trace: { policy: { source: "system-default", decisions: [{ result: "require_review" }] }, escalation: { required: true }, outcome: { status: "ready_for_review" } },
    });
    expect(f.rpc.mock.calls[2][1]).toMatchObject({
      target_interaction_status: "escalated", target_review: { proposed_action: { execute: false } },
    });
  });
  it("preserves record-only behavior for a qualified service request with an explicit allow policy", async () => {
    const f = fixture({}, undefined, [{ id: "allow-1", effect: "allow", description: "Record service requests", priority: 10 }]);
    await expect(runEdgePipeline({ ...f.input, message: "Please repair the equipment" })).resolves.toMatchObject({
      duplicate: false, trace: { policy: { source: "workspace" }, escalation: { required: false }, outcome: { status: "recorded" } },
    });
    expect(f.rpc.mock.calls[2][1]).toMatchObject({ target_interaction_status: "qualified", target_review: null });
  });
  it("requires review when the bounded active policy result may omit restrictive policies", async () => {
    const policies = Array.from({ length: 20 }, (_, i) => ({
      id: `allow-${i}`, effect: "allow", description: "Record service requests", priority: i + 1,
    }));
    const f = fixture({}, undefined, policies);
    await expect(runEdgePipeline({ ...f.input, message: "Please repair the equipment" })).resolves.toMatchObject({
      duplicate: false, trace: { policy: { source: "workspace", decisions: expect.arrayContaining([
        expect.objectContaining({ id: "system-policy-read-boundary-v1", result: "require_review" }),
      ]) }, escalation: { required: true }, outcome: { status: "ready_for_review" } },
    });
    expect(f.rpc.mock.calls[2][1]).toMatchObject({
      target_interaction_status: "escalated", target_review: { proposed_action: { execute: false } },
    });
  });
  it("preserves record-only behavior below the policy evaluation bound", async () => {
    const policies = Array.from({ length: 19 }, (_, i) => ({
      id: `allow-${i}`, effect: "allow", description: "Record service requests", priority: i + 1,
    }));
    const f = fixture({}, undefined, policies);
    await expect(runEdgePipeline({ ...f.input, message: "Please repair the equipment" })).resolves.toMatchObject({
      trace: { escalation: { required: false }, outcome: { status: "recorded" } },
    });
    expect(f.rpc.mock.calls[2][1]).toMatchObject({ target_interaction_status: "qualified", target_review: null });
  });
  it("replays a processed intake without claiming or writing", async () => {
    const f = fixture({ edge_intake_receive: { data: [{ interaction_id: "int-1", state: "processed", duplicate: true }], error: null } });
    await expect(runEdgePipeline(f.input)).resolves.toMatchObject({ duplicate: true, interaction: { id: "int-1" } });
    expect(f.called()).toEqual(["edge_intake_receive"]);
  });
  it("does not return a replay row that does not match the requested receipt", async () => {
    const f = fixture({ edge_intake_receive: { data: [{ interaction_id: "int-other", state: "processed", duplicate: true }], error: null } });
    await expect(runEdgePipeline(f.input)).rejects.toThrow("INTERACTION_LOOKUP_FAILED");
    expect(f.called()).toEqual(["edge_intake_receive"]);
  });
  it.each([
    { interaction_id: "", state: "received", duplicate: false },
    { interaction_id: "int-1", state: "received", duplicate: "false" },
    { interaction_id: "int-1", state: "unknown_state", duplicate: true },
    { interaction_id: "int-1", duplicate: true },
    { interaction_id: "int-1", state: "processed", duplicate: false },
  ])("rejects malformed intake receipts before claiming: %j", async (receipt) => {
    const f = fixture({ edge_intake_receive: { data: [receipt], error: null } });
    await expect(runEdgePipeline(f.input)).rejects.toThrow("INTAKE_RECEIPT_UNCONFIRMED");
    expect(f.called()).toEqual(["edge_intake_receive"]);
  });
  it("rejects an ambiguous multi-row receipt before claiming", async () => {
    const receipt = { interaction_id: "int-1", state: "received", duplicate: false };
    const f = fixture({ edge_intake_receive: { data: [receipt, receipt], error: null } });
    await expect(runEdgePipeline(f.input)).rejects.toThrow("EDGE_INTAKE_RECEIVE_AMBIGUOUS");
    expect(f.called()).toEqual(["edge_intake_receive"]);
  });
  it.each([
    { claim_token: "claim-1", attempt: 1, state: "processed" },
    { claim_token: 42, attempt: 1, state: "processing" },
    { claim_token: "", attempt: 1, state: "processing" },
    { claim_token: "claim-1", attempt: 0, state: "processing" },
    { claim_token: "claim-1", attempt: 1.5, state: "processing" },
    { claim_token: "claim-1", attempt: "1", state: "processing" },
  ])("never processes or releases an unconfirmed claim: %j", async (claim) => {
    const f = fixture({ edge_intake_claim: { data: [claim], error: null } });
    await expect(runEdgePipeline(f.input)).rejects.toThrow("INTAKE_CLAIM_UNCONFIRMED");
    expect(f.called()).toEqual(["edge_intake_receive", "edge_intake_claim"]);
    expect(f.from).not.toHaveBeenCalled();
  });
  it("maps an idempotency collision to 409 without processing", async () => {
    const f = fixture({ edge_intake_receive: { data: null, error: { code: "QE409" } } });
    await expect(runEdgePipeline(f.input)).rejects.toMatchObject({ status: 409, code: "idempotency_conflict" });
    expect(f.called()).toEqual(["edge_intake_receive"]);
  });
  it("refuses intake for an installation revoked before receipt", async () => {
    const f = fixture({ edge_intake_receive: { data: null, error: { code: "QE410" } } });
    await expect(runEdgePipeline(f.input)).rejects.toMatchObject({ status: 404, code: "installation_unavailable" });
  });
  it("reports a live claim held by another worker as in progress", async () => {
    const f = fixture({ edge_intake_claim: { data: [{ claim_token: null, attempt: 1, state: "processing" }], error: null } });
    await expect(runEdgePipeline(f.input)).rejects.toMatchObject({ status: 409, code: "interaction_in_progress" });
    expect(f.called()).not.toContain("edge_intake_complete");
  });
  it("does not rerun a terminal intake", async () => {
    const f = fixture({ edge_intake_claim: { data: [{ claim_token: null, attempt: 5, state: "failed_terminal" }], error: null } });
    await expect(runEdgePipeline(f.input)).rejects.toMatchObject({ code: "interaction_recovery_required" });
    expect(f.called()).not.toContain("edge_intake_complete");
  });
  it.each(["workspace_business_context", "knowledge_documents", "policies"])("releases the claim as retryable when %s cannot be read", async (table) => {
    const f = fixture({}, table);
    await expect(runEdgePipeline(f.input)).rejects.toThrow();
    expect(f.called()).toEqual(["edge_intake_receive", "edge_intake_claim", "edge_intake_fail"]);
    expect(f.rpc.mock.calls[2][1]).toMatchObject({ target_interaction_id: "int-1", target_claim_token: "claim-1", target_retryable: true });
  });
  it("treats revocation during processing as unavailable, not as a receipt", async () => {
    const f = fixture({ edge_intake_complete: { data: [{ state: "failed_terminal", trace_id: null, duplicate: false }], error: null } });
    await expect(runEdgePipeline(f.input)).rejects.toMatchObject({ status: 404, code: "installation_unavailable" });
    expect(f.called()).not.toContain("edge_intake_fail");
  });
  it.each([
    { state: "processing", trace_id: "qn_int-1", duplicate: false },
    { state: "processed", trace_id: null, duplicate: false },
    { state: "processed", trace_id: "qn_other", duplicate: false },
    { state: "processed", trace_id: "qn_int-1", duplicate: "false" },
  ])("never confirms a malformed completion response: %j", async (completion) => {
    const f = fixture({ edge_intake_complete: { data: [completion], error: null } });
    await expect(runEdgePipeline(f.input)).rejects.toThrow("INTAKE_COMPLETION_UNCONFIRMED");
    expect(f.called()).toEqual(["edge_intake_receive", "edge_intake_claim", "edge_intake_complete", "edge_intake_fail"]);
    expect(f.rpc.mock.calls[3][1]).toMatchObject({ target_interaction_id: "int-1", target_claim_token: "claim-1", target_retryable: true });
  });
  it("does not release a claim it has already lost", async () => {
    const f = fixture({ edge_intake_complete: { data: null, error: { code: "QE423" } } });
    await expect(runEdgePipeline(f.input)).rejects.toMatchObject({ status: 409, code: "interaction_in_progress" });
    expect(f.called()).not.toContain("edge_intake_fail");
  });
});

describe("atomic Business customer intake pipeline", () => {
  const businessInput = (f: ReturnType<typeof fixture>): EdgePipelineInput => ({
    ...f.input, source: "app", installationId: null, channelSessionId: null,
    actorId: "verified-actor", customerIdentity: { fullName: "Customer Name", email: "customer@example.invalid" },
  });
  it("creates the customer and receipt through one RPC before claim and processing", async () => {
    const f = fixture();
    await expect(runEdgePipeline(businessInput(f))).resolves.toMatchObject({
      duplicate: false, trace: { customerId: "customer-1", interactionId: "int-1" },
    });
    expect(f.called()).toEqual(["edge_intake_receive_customer", "edge_intake_claim", "edge_intake_complete"]);
    expect(f.rpc.mock.calls[0][1]).toEqual({
      target_workspace_id: "workspace-1", target_actor_id: "verified-actor",
      target_full_name: "Customer Name", target_email: "customer@example.invalid",
      target_idempotency_key: "request-key-123456789", target_message: "Request a quote",
    });
  });
  it("does not process an already completed atomic customer receipt twice", async () => {
    const f = fixture({ edge_intake_receive_customer: { data: [{ interaction_id: "int-1", state: "processed", duplicate: true, customer_id: "customer-1" }], error: null } }, undefined, [], { ...interactionRow, customer_id: "customer-1" });
    await expect(runEdgePipeline(businessInput(f))).resolves.toMatchObject({ duplicate: true, interaction: { customer_id: "customer-1" } });
    expect(f.called()).toEqual(["edge_intake_receive_customer"]);
  });
  it.each([null, "customer-other"])("rejects a replay with a mismatched resolved customer: %s", async (customer_id) => {
    const f = fixture({ edge_intake_receive_customer: { data: [{ interaction_id: "int-1", state: "processed", duplicate: true, customer_id: "customer-1" }], error: null } }, undefined, [], { ...interactionRow, customer_id });
    await expect(runEdgePipeline(businessInput(f))).rejects.toThrow("INTERACTION_LOOKUP_FAILED");
    expect(f.called()).toEqual(["edge_intake_receive_customer"]);
  });
  it.each([
    ["QE403", "forbidden", 403], ["QE422", "invalid_customer_intake", 400], ["QE409", "idempotency_conflict", 409],
  ] as const)("fails closed before claim for %s", async (sqlstate, code, status) => {
    const f = fixture({ edge_intake_receive_customer: { data: null, error: { code: sqlstate } } });
    await expect(runEdgePipeline(businessInput(f))).rejects.toMatchObject({ code, status });
    expect(f.called()).toEqual(["edge_intake_receive_customer"]);
  });
  it("rejects customer identity mixed with a pre-resolved ID or installation", async () => {
    for (const extra of [{ customerId: "other" }, { source: "edge_installation" as const, installationId: "install-1" }]) {
      const f = fixture();
      await expect(runEdgePipeline({ ...businessInput(f), ...extra })).rejects.toThrow("INVALID_CUSTOMER_INTAKE_BINDING");
      expect(f.called()).toEqual([]);
    }
  });
  it.each([undefined, "   "])("fails closed if the atomic receipt omits a usable customer: %s", async (customer_id) => {
    const f = fixture({ edge_intake_receive_customer: { data: [{ interaction_id: "int-1", state: "received", duplicate: false, customer_id }], error: null } });
    await expect(runEdgePipeline(businessInput(f))).rejects.toThrow("CUSTOMER_RECEIPT_INVALID");
    expect(f.called()).toEqual(["edge_intake_receive_customer"]);
  });
});

describe("actor-bound generic App receipt pipeline", () => {
  const appInput = (f: ReturnType<typeof fixture>): EdgePipelineInput => ({
    ...f.input, source: "app", installationId: null, channelSessionId: null,
    actorId: "verified-actor",
  });
  it("never calls the unbound receipt for a verified App actor", async () => {
    const f = fixture();
    await expect(runEdgePipeline({ ...appInput(f), customerId: "known-customer" })).resolves.toMatchObject({ duplicate: false });
    expect(f.called()).toEqual(["edge_intake_receive_app", "edge_intake_claim", "edge_intake_complete"]);
    expect(f.rpc.mock.calls[0][1]).toEqual({
      target_workspace_id: "workspace-1", target_actor_id: "verified-actor",
      target_idempotency_key: "request-key-123456789", target_message: "Request a quote",
      target_customer_id: "known-customer",
    });
  });
  it("requires the verified actor before any RPC", async () => {
    const f = fixture();
    await expect(runEdgePipeline({ ...appInput(f), actorId: undefined })).rejects.toMatchObject({ code: "forbidden", status: 403 });
    expect(f.called()).toEqual([]);
  });
  it.each([
    ["QE403", "forbidden", 403], ["QE422", "invalid_customer_intake", 400], ["QE409", "idempotency_conflict", 409],
  ] as const)("denies %s before claim", async (sqlstate, code, status) => {
    const f = fixture({ edge_intake_receive_app: { data: null, error: { code: sqlstate } } });
    await expect(runEdgePipeline(appInput(f))).rejects.toMatchObject({ code, status });
    expect(f.called()).toEqual(["edge_intake_receive_app"]);
  });
  it("replays a completed App receipt without claiming twice", async () => {
    const f = fixture({ edge_intake_receive_app: { data: [{ interaction_id: "int-1", state: "processed", duplicate: true }], error: null } });
    await expect(runEdgePipeline(appInput(f))).resolves.toMatchObject({ duplicate: true });
    expect(f.called()).toEqual(["edge_intake_receive_app"]);
  });
});
