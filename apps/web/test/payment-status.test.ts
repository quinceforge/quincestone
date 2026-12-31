import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "../api/payment-status";

const sessionId = "cs_test_assessment";
const session = {
  id: sessionId, livemode: false,
  mode: "payment",
  client_reference_id: "assessment-private",
  metadata: { assessment_reference: "assessment-private", customer_name: "Private Name", company: "Private Company" },
  customer_details: { email: "private@example.com" },
  payment_status: "paid",
  status: "complete",
  line_items: { has_more: false, data: [{ price: { id: "price_1U3dgMDkiDyuKOPPBLvnH3jh" }, quantity: 1 }] },
};

async function invoke(data: unknown, ok = true, method = "GET") {
  const fetchMock = vi.fn().mockResolvedValue({ ok, status: ok ? 200 : 404, json: async () => data });
  vi.stubGlobal("fetch", fetchMock);
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() };
  await handler({ method, query: { session_id: sessionId } }, res);
  return { res, fetchMock };
}

describe("corporate guest payment status", () => {
  beforeEach(() => { vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture"); vi.stubEnv("QUINCESTONE_PAYMENT_STATUS_ENABLED","true"); vi.stubEnv("QUINCESTONE_PAYMENT_STATUS_MODE","test"); });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("returns only payment state, disables caching, and never returns customer details", async () => {
    const { res, fetchMock } = await invoke(session);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ state: "paid", paid: true });
    expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
    expect(fetchMock.mock.calls[0][0]).toContain("expand[]=line_items");
  });

  it.each([
    { mode: "subscription" },
    { client_reference_id: "different" },
    { metadata: {} },
    { line_items: { has_more: true, data: session.line_items.data } },
    { line_items: { has_more: false, data: [{ price: { id: "price_other" }, quantity: 1 }] } },
    { line_items: { has_more: false, data: [{ price: session.line_items.data[0].price, quantity: 2 }] } },
  ])("rejects unrelated or ambiguous checkout sessions: %j", async (change) => {
    const { res } = await invoke({ ...session, ...change });
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "Checkout session not found." });
  });

  it("does not mark an unpaid checkout paid", async () => {
    const { res } = await invoke({ ...session, payment_status: "unpaid", status: "expired" });
    expect(res.json).toHaveBeenCalledWith({ state: "expired", paid: false });
  });

  it("handles provider rejection without leaking its response", async () => {
    const { res } = await invoke(session, false);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "Checkout session not found." });
  });
});
