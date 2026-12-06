import { describe, expect, it, vi } from "vitest";
import { MAX_EDGE_BODY_BYTES, normalizeEdgeOrigin, publicEdgeReceipt, readEdgeJson } from "../../../../supabase/functions/_shared/edge-intake";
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

const row = {
  id: "int-1", source: "edge_installation", installation_id: "install-1",
  channel_session_id: "session-1", customer_id: null, message: "Request a quote",
  status: "escalated", trace_id: "trace-1", outcome: { summary: "internal note" },
};
function fixture(existing: unknown, race?: unknown) {
  const select = vi.fn();
  const single = vi.fn().mockResolvedValue({ error: { code: "23505" }, data: null });
  const insert = vi.fn().mockReturnValue({ select: () => ({ single }) });
  const lookup = vi.fn().mockResolvedValueOnce({ data: existing, error: null })
    .mockResolvedValueOnce({ data: race, error: null });
  const eq = vi.fn().mockReturnThis();
  const query = { eq, maybeSingle: lookup };
  select.mockReturnValue(query);
  const admin = { from: vi.fn().mockReturnValue({ select, insert }) };
  const input: EdgePipelineInput = {
    admin, workspace: { id: "workspace-1", name: "Business" }, source: "edge_installation",
    installationId: "install-1", channelSessionId: "session-1", message: "Request a quote",
    idempotencyKey: "request-key-123456789",
  };
  return { input, insert, eq };
}
describe("Edge interaction replay boundary", () => {
  it("replays only the identical request and does not write", async () => {
    const f = fixture(row);
    await expect(runEdgePipeline(f.input)).resolves.toMatchObject({ duplicate: true, interaction: { id: row.id } });
    expect(f.eq).toHaveBeenCalledWith("workspace_id", "workspace-1");
    expect(f.insert).not.toHaveBeenCalled();
  });
  it.each([
    { installation_id: "install-2" }, { source: "app", installation_id: null },
    { channel_session_id: "another-session" }, { customer_id: "another-customer" }, { message: "Different request" },
  ])("rejects replay collisions without returning or mutating the interaction: %j", async (change) => {
    const f = fixture({ ...row, ...change });
    await expect(runEdgePipeline(f.input)).rejects.toMatchObject({ status: 409, code: "idempotency_conflict" });
    expect(f.insert).not.toHaveBeenCalled();
  });
  it("rechecks replay binding after an insert uniqueness conflict", async () => {
    const f = fixture(null, { ...row, installation_id: "install-2" });
    await expect(runEdgePipeline(f.input)).rejects.toMatchObject({ status: 409 });
    expect(f.insert).toHaveBeenCalledOnce();
  });
  it("accepts the identical racing insertion as a duplicate", async () => {
    const f = fixture(null, row);
    await expect(runEdgePipeline(f.input)).resolves.toMatchObject({ duplicate: true });
  });
  it("does not rerun a failed interaction with potentially persisted side effects", async () => {
    const f = fixture({ ...row, status: "failed" });
    await expect(runEdgePipeline(f.input)).rejects.toMatchObject({ status: 503, code: "interaction_recovery_required" });
    expect(f.insert).not.toHaveBeenCalled();
  });
});
