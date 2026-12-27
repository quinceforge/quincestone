import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "./route";

const mocks = vi.hoisted(() => ({
  getCurrentWorkspace: vi.fn(), createClient: vi.fn(), from: vi.fn(), rpc: vi.fn(), select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn(),
}));
vi.mock("../../../../lib/workspace-context", () => ({ getCurrentWorkspace: mocks.getCurrentWorkspace }));
vi.mock("../../../../lib/supabase/server", () => ({ createClient: mocks.createClient }));

const id = "e7000000-0000-4000-8000-000000000001";
const params = { params: Promise.resolve({ id }) };
const authority = { workspace: { id: "workspace-b" }, user: { id: "user-b" }, role: "admin" };
const request = (body = JSON.stringify({ decision: "approved", reason: "Reviewed the evidence" }), query = "workspace=business-b", headers: Record<string, string> = {}) =>
  new Request("https://app.quincestone.com/api/human-reviews/" + id + "?" + query, {
    method: "PATCH", body, headers: { "content-type": "application/json", origin: "https://app.quincestone.com", ...headers },
  });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getCurrentWorkspace.mockResolvedValue(authority);
  const chain = { select: mocks.select, eq: mocks.eq, maybeSingle: mocks.maybeSingle };
  mocks.from.mockReturnValue(chain);
  mocks.select.mockReturnValue(chain);
  mocks.eq.mockReturnValue(chain);
  mocks.maybeSingle.mockResolvedValue({ data: { id }, error: null });
  mocks.createClient.mockResolvedValue({ from: mocks.from, rpc: mocks.rpc });
  mocks.rpc.mockResolvedValue({ data: { ok: true, review_id: id, decision: "approved" }, error: null });
});

describe("governed human review route", () => {
  it("selects the authorized workspace and invokes only the decision RPC", async () => {
    const result = await PATCH(request(), params);
    expect(result.status).toBe(200);
    expect(mocks.getCurrentWorkspace).toHaveBeenCalledWith("business-b");
    expect(mocks.from).toHaveBeenCalledWith("human_reviews");
    expect(mocks.eq).toHaveBeenCalledWith("workspace_id", "workspace-b");
    expect(mocks.eq).toHaveBeenCalledWith("id", id);
    expect(mocks.rpc).toHaveBeenCalledWith("decide_human_review", {
      target_review: id, target_decision: "approved", target_reason: "Reviewed the evidence",
    });
  });
  it.each([
    ["workspace=business-b", { origin: "https://shop.quincestone.com" }, 403],
    ["workspace=a&workspace=b", {}, 400],
    ["workspace=business-b", { "content-type": "text/plain" }, 415],
    ["workspace=business-b", { "content-length": "20000" }, 413],
  ] as [string, Record<string, string>, number][])("rejects unsafe request metadata before lookup (%s)", async (query, headers, status) => {
    expect((await PATCH(request(undefined, query, headers), params)).status).toBe(status);
    expect(mocks.getCurrentWorkspace).not.toHaveBeenCalled();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it("confirms a canonical UUID receipt for an uppercase review path", async () => {
    const uppercaseId = id.toUpperCase();
    const upperRequest = new Request(request().url.replace(id, uppercaseId), {
      method: "PATCH", body: JSON.stringify({ decision: "approved", reason: "Reviewed the evidence" }),
      headers: { "content-type": "application/json", origin: "https://app.quincestone.com" },
    });
    const result = await PATCH(upperRequest, { params: Promise.resolve({ id: uppercaseId }) });
    expect(result.status).toBe(200);
    expect(mocks.eq).toHaveBeenCalledWith("id", id);
    expect(mocks.rpc).toHaveBeenCalledWith("decide_human_review", {
      target_review: id, target_decision: "approved", target_reason: "Reviewed the evidence",
    });
    expect(await result.json()).toMatchObject({ review_id: id, decision: "approved" });
  });
  it("refuses ordinary members before any decision mutation", async () => {
    mocks.getCurrentWorkspace.mockResolvedValue({ ...authority, role: "member" });
    expect((await PATCH(request(), params)).status).toBe(403);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it("refuses a review not found in the selected workspace", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    expect((await PATCH(request(), params)).status).toBe(404);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("rejects malformed review IDs", async () => {
    expect((await PATCH(request(), { params: Promise.resolve({ id: "not-a-uuid" }) })).status).toBe(400);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it.each([null, [], {}, { ok: false, review_id: id, decision: "approved" },
    { ok: true, review_id: "another-review", decision: "approved" },
    { ok: true, review_id: id, decision: "rejected" },
  ])("does not confirm an incomplete or mismatched decision receipt (%j)", async data => {
    mocks.rpc.mockResolvedValue({ data, error: null });
    const result = await PATCH(request(), params);
    expect(result.status).toBe(502);
    expect(await result.json()).toMatchObject({ error: { code: "review_decision_unconfirmed" } });
  });
  it.each([["42501", 403], ["P0002", 404], ["23514", 409], ["22023", 400], ["XX000", 500]] as const)(
    "does not expose database error text (%s)", async (code, status) => {
      mocks.rpc.mockResolvedValue({ data: null, error: { code, message: "private database diagnostic" } });
      const result = await PATCH(request(), params);
      expect(result.status).toBe(status);
      expect(await result.text()).not.toContain("private database diagnostic");
    },
  );
});
