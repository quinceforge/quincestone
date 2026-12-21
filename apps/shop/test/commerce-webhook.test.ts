import { createHmac } from "node:crypto";
import { Readable } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpcMock, createClientMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  createClientMock: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: createClientMock,
}));

import handler from "../api/commerce-webhook";

const secret = "whsec_test_secret";
const event = {
  id: "evt_test_123",
  type: "checkout.session.completed",
  created: 1795000000,
  data: { object: { id: "cs_test_123", payment_status: "paid", amount_total: 5000, currency: "usd", metadata: { order_id: "11111111-1111-4111-8111-111111111111" } } },
};

function request(payload: string, method = "POST", validSignature = true) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  return Object.assign(Readable.from([Buffer.from(payload)]), {
    method,
    headers: {
      "stripe-signature": validSignature ? `t=${timestamp},v1=${signature}` : `t=${timestamp},v1=invalid`,
    },
  });
}

function response() {
  return {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) { this.statusCode = code; return this; },
    json(value: unknown) { this.body = value; return value; },
  };
}

describe("Stripe commerce webhook boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    vi.stubEnv("SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-test-key");
    rpcMock.mockResolvedValue({ data: { received: true, state: "processed", reconciled: true }, error: null });
    createClientMock.mockReturnValue({ rpc: rpcMock });
  });

  it("rejects non-POST requests without calling Supabase", async () => {
    const res = response();
    await handler(request(JSON.stringify(event), "GET") as never, res as never);
    expect(res.statusCode).toBe(405);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("rejects invalid signatures before calling Supabase", async () => {
    const payload = JSON.stringify(event);
    const res = response();
    await handler(request(payload, "POST", false) as never, res as never);
    expect(res.statusCode).toBe(400);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("delegates a verified event to the atomic database transaction", async () => {
    const payload = JSON.stringify(event);
    const res = response();
    await handler(request(payload) as never, res as never);
    expect(createClientMock).toHaveBeenCalledWith("https://project.supabase.co", "service-role-test-key", {
      auth: { persistSession: false },
    });
    expect(rpcMock).toHaveBeenCalledWith("process_stripe_webhook_event", { p_event: event });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ received: true });
  });

  it("returns success for an event already claimed by another delivery", async () => {
    rpcMock.mockResolvedValue({ data: { received: true, state: "processed", duplicate: true }, error: null });
    const res = response();
    await handler(request(JSON.stringify(event)) as never, res as never);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ received: true, duplicate: true });
  });

  it("reports manual reconciliation without implying a successful order transition", async () => {
    rpcMock.mockResolvedValue({ data: { received: true, state: "review", reconciled: false, review: true }, error: null });
    const res = response();
    await handler(request(JSON.stringify(event)) as never, res as never);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ received: true, reconciled: false, review: true });
  });

  it("returns a retryable server response when the transaction fails", async () => {
    rpcMock.mockResolvedValue({ data: null, error: new Error("transaction rolled back") });
    const res = response();
    await handler(request(JSON.stringify(event)) as never, res as never);
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: "Webhook reconciliation failed; Stripe may safely retry this event." });
  });

  it("rejects malformed event JSON", async () => {
    const res = response();
    await handler(request("{not-json") as never, res as never);
    expect(res.statusCode).toBe(400);
    expect(createClientMock).not.toHaveBeenCalled();
  });
});

describe("Stripe commerce webhook handler contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    vi.stubEnv("SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-test-key");
    rpcMock.mockResolvedValue({ data: { received: true, state: "processed", reconciled: true, review: false }, error: null });
  });

  function signed(payload: string, header: (timestamp: string, signature: string) => string, timestamp = Math.floor(Date.now() / 1000)) {
    const signature = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
    return Object.assign(Readable.from([Buffer.from(payload)]), {
      method: "POST",
      headers: { "stripe-signature": header(String(timestamp), signature) },
    });
  }

  // A client whose only capability is the RPC: any table read or write throws.
  function rpcOnlyClient() {
    return new Proxy({ rpc: rpcMock }, {
      get(target, property) {
        if (property === "rpc") return target.rpc;
        if (property === "then") return undefined;
        throw new Error(`webhook used supabase.${String(property)}`);
      },
    });
  }

  it("makes exactly one database call, the reconciliation RPC, with the verified event unchanged", async () => {
    createClientMock.mockReturnValue(rpcOnlyClient());
    const payload = JSON.stringify(event);
    const res = response();
    await handler(request(payload) as never, res as never);
    expect(res.statusCode).toBe(200);
    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(rpcMock).toHaveBeenCalledWith("process_stripe_webhook_event", { p_event: JSON.parse(payload) });
  });

  it.each([
    ["the database asks for a retry", { data: { received: true, retry: true, state: "failed" }, error: null }],
    ["the ledger reports a failed attempt", { data: { received: true, state: "failed" }, error: null }],
    ["the RPC returns no result", { data: null, error: null }],
    ["the RPC omits the terminal state", { data: { received: true }, error: null }],
    ["the ledger is still processing", { data: { received: true, state: "processing" }, error: null }],
    ["the RPC contradicts a terminal state", { data: { received: true, retry: true, state: "processed" }, error: null }],
    ["the RPC returns an unexpected shape", { data: [{ received: true }], error: null }],
    ["the RPC returns a database error", { data: null, error: { code: "40P01", message: "deadlock detected" } }],
  ])("returns 5xx so Stripe retries when %s", async (_label, outcome) => {
    createClientMock.mockReturnValue(rpcOnlyClient());
    rpcMock.mockResolvedValue(outcome);
    const res = response();
    await handler(request(JSON.stringify(event)) as never, res as never);
    expect(res.statusCode).toBe(500);
    expect(res.body).not.toHaveProperty("received");
  });

  it("returns 5xx when the database is unreachable", async () => {
    createClientMock.mockReturnValue(rpcOnlyClient());
    rpcMock.mockRejectedValue(new TypeError("fetch failed"));
    const res = response();
    await handler(request(JSON.stringify(event)) as never, res as never);
    expect(res.statusCode).toBe(500);
  });

  it("acknowledges a committed money review without claiming the order was paid", async () => {
    createClientMock.mockReturnValue(rpcOnlyClient());
    rpcMock.mockResolvedValue({ data: { received: true, state: "review", reconciled: false, review: true }, error: null });
    const res = response();
    await handler(request(JSON.stringify(event)) as never, res as never);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ received: true, reconciled: false, review: true });
  });

  it("acknowledges an ignored event type", async () => {
    createClientMock.mockReturnValue(rpcOnlyClient());
    rpcMock.mockResolvedValue({ data: { received: true, state: "ignored", reconciled: false, review: false }, error: null });
    const res = response();
    await handler(request(JSON.stringify({ ...event, type: "customer.created" })) as never, res as never);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ received: true, reconciled: false });
  });

  it("returns 503 without touching the database when secrets are missing", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const res = response();
    await handler(request(JSON.stringify(event)) as never, res as never);
    expect(res.statusCode).toBe(503);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("rejects a missing signature header", async () => {
    const res = response();
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(event))]), { method: "POST", headers: {} });
    await handler(req as never, res as never);
    expect(res.statusCode).toBe(400);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("rejects a signature outside the five minute tolerance", async () => {
    const payload = JSON.stringify(event);
    const res = response();
    await handler(signed(payload, (t, s) => `t=${t},v1=${s}`, Math.floor(Date.now() / 1000) - 301) as never, res as never);
    expect(res.statusCode).toBe(400);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("rejects a body that differs from the signed payload", async () => {
    const payload = JSON.stringify(event);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
    const tampered = JSON.stringify({ ...event, data: { object: { ...event.data.object, amount_total: 1 } } });
    const req = Object.assign(Readable.from([Buffer.from(tampered)]), {
      method: "POST",
      headers: { "stripe-signature": `t=${timestamp},v1=${signature}` },
    });
    const res = response();
    await handler(req as never, res as never);
    expect(res.statusCode).toBe(400);
    expect(createClientMock).not.toHaveBeenCalled();
  });


  it("rejects a byte-modified body that decodes to the same text as the signed body", async () => {
    const payload = JSON.stringify({ ...event, note: "\uFFFD" });
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
    const index = Buffer.from(payload).indexOf(Buffer.from("\uFFFD"));
    const bytes = Buffer.from(payload);
    const altered = Buffer.concat([bytes.subarray(0, index), Buffer.from([0xff]), bytes.subarray(index + 3)]);
    expect(altered.toString("utf8")).toBe(payload);
    const req = Object.assign(Readable.from([altered]), {
      method: "POST",
      headers: { "stripe-signature": `t=${timestamp},v1=${signature}` },
    });
    const res = response();
    await handler(req as never, res as never);
    expect(res.statusCode).toBe(400);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("rejects malformed UTF-8 even when the original bytes have a valid signature", async () => {
    const payload = JSON.stringify({ ...event, note: "\uFFFD" });
    const bytes = Buffer.from(payload);
    const index = bytes.indexOf(Buffer.from("\uFFFD"));
    const malformed = Buffer.concat([bytes.subarray(0, index), Buffer.from([0xff]), bytes.subarray(index + 3)]);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", secret).update(`${timestamp}.`).update(malformed).digest("hex");
    const req = Object.assign(Readable.from([malformed]), {
      method: "POST",
      headers: { "stripe-signature": `t=${timestamp},v1=${signature}` },
    });
    const res = response();
    await handler(req as never, res as never);
    expect(res.statusCode).toBe(400);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("rejects a matching hex prefix followed by invalid signature characters", async () => {
    const res = response();
    await handler(signed(JSON.stringify(event), (t, s) => `t=${t},v1=${s}zz`) as never, res as never);
    expect(res.statusCode).toBe(400);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("accepts any matching v1 signature during secret rotation", async () => {
    createClientMock.mockReturnValue(rpcOnlyClient());
    const payload = JSON.stringify(event);
    const res = response();
    await handler(signed(payload, (t, s) => `t=${t},v1=${"0".repeat(64)},v1=${s},v0=legacy`) as never, res as never);
    expect(res.statusCode).toBe(200);
    expect(rpcMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["missing created", { ...event, created: undefined }],
    ["non-integer created", { ...event, created: 1.5 }],
    ["missing data.object", { ...event, data: {} }],
    ["array data.object", { ...event, data: { object: [] } }],
    ["empty id", { ...event, id: "" }],
  ])("rejects a signed envelope with %s before the database", async (_label, value) => {
    const res = response();
    await handler(request(JSON.stringify(value)) as never, res as never);
    expect(res.statusCode).toBe(400);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("never trusts a browser return from Checkout", async () => {
    // The success_url redirect carries session_id in the query string. It is a GET
    // and has no Stripe signature, so it can never reach reconciliation.
    const res = response();
    const req = Object.assign(Readable.from([Buffer.alloc(0)]), {
      method: "GET",
      url: "/api/commerce-webhook?session_id=cs_test_123",
      headers: {},
    });
    await handler(req as never, res as never);
    expect(res.statusCode).toBe(405);
    const post = Object.assign(Readable.from([Buffer.from(JSON.stringify(event))]), {
      method: "POST",
      url: "/api/commerce-webhook?session_id=cs_test_123",
      headers: {},
    });
    await handler(post as never, res as never);
    expect(res.statusCode).toBe(400);
    expect(createClientMock).not.toHaveBeenCalled();
  });
});
