import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as edge } from "./route";
import { POST as interaction } from "../../interactions/run/route";

const mocks = vi.hoisted(() => ({ getCurrentWorkspace: vi.fn(), createClient: vi.fn(), forwardWorkspaceEdge: vi.fn(), from: vi.fn(), lookup: vi.fn() }));
vi.mock("../../../../lib/workspace-context", () => ({ getCurrentWorkspace: mocks.getCurrentWorkspace }));
vi.mock("../../../../lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("../../../../lib/edge-workspace-runtime", async importOriginal => ({
  ...await importOriginal<typeof import("../../../../lib/edge-workspace-runtime")>(), forwardWorkspaceEdge: mocks.forwardWorkspaceEdge,
}));

const authority = { user: { id: "user-id" }, workspace: { id: "workspace-b", slug: "business-b" }, role: "admin" };
const payload = { full_name: "QA Customer", email: "qa@example.invalid", message: "Request a quote.", idempotency_key: "request-key-0001", workspace_id: "untrusted-workspace" };
const request = (path: string, data: Record<string, unknown> = payload, selection = "business-b") => new Request(
  "https://app.quincestone.com/api/" + path + "/run?workspace=" + selection,
  { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }
);
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("EDGE_ATOMIC_CUSTOMER_INTAKE_ENABLED", "true");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.example.invalid");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fixture-key");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "fixture-publishable");
  mocks.getCurrentWorkspace.mockResolvedValue(authority);
  mocks.createClient.mockResolvedValue({
    auth: { getSession: async () => ({ data: { session: { access_token: "fixture-session", user: { id: "user-id" } } } }) },
    from: mocks.from,
  });
  mocks.forwardWorkspaceEdge.mockResolvedValue(new Response(JSON.stringify({ duplicate: true }), { status: 200 }));
});
afterEach(() => vi.unstubAllEnvs());

describe("authorized Edge API route boundaries", () => {
  it("uses the explicit business on the legacy route and ignores a body workspace", async () => {
    expect((await edge(request("edge"))).status).toBe(200);
    expect(mocks.getCurrentWorkspace).toHaveBeenCalledWith("business-b");
    expect(mocks.forwardWorkspaceEdge).toHaveBeenCalledWith(expect.objectContaining({ workspaceId: "workspace-b", idempotencyKey: payload.idempotency_key, anonKey: "fixture-publishable" }));
  });
  it.each([edge, interaction])("does not fall back on denied explicit workspace", async handler => {
    mocks.getCurrentWorkspace.mockResolvedValue(null);
    expect((await handler(request("edge", payload, "denied"))).status).toBe(401);
    expect(mocks.getCurrentWorkspace).toHaveBeenCalledWith("denied");
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.forwardWorkspaceEdge).not.toHaveBeenCalled();
  });
  it.each([edge, interaction])("rejects invalid idempotency keys before any DB mutation or provider call", async handler => {
    expect((await handler(request("edge", { ...payload, idempotency_key: "short" }))).status).toBe(400);
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.forwardWorkspaceEdge).not.toHaveBeenCalled();
  });
  it.each([edge, interaction])("rejects a session that does not belong to the authorized identity", async handler => {
    mocks.createClient.mockResolvedValue({ auth: { getSession: async () => ({ data: { session: { access_token: "fixture-session", user: { id: "wrong-user" } } } }) } });
    expect((await handler(request("edge"))).status).toBe(401);
    expect(mocks.forwardWorkspaceEdge).not.toHaveBeenCalled();
  });
  it("rejects missing runtime configuration before customer lookup or mutation", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect((await interaction(request("interactions"))).status).toBe(500);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it.each([edge, interaction])("rejects same-site sibling mutations before authority lookup", async handler => {
    const crossSite = new Request("https://app.quincestone.com/api/edge/run?workspace=business-b", {
      method: "POST", headers: { "content-type": "application/json", origin: "https://shop.quincestone.com", "sec-fetch-site": "same-site" }, body: JSON.stringify(payload),
    });
    expect((await handler(crossSite)).status).toBe(403);
    expect(mocks.getCurrentWorkspace).not.toHaveBeenCalled();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it("requires a caller-held idempotency key for recoverable named intake", async () => {
    const response = await interaction(request("interactions", { ...payload, idempotency_key: undefined }));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "invalid_idempotency_key" } });
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.forwardWorkspaceEdge).not.toHaveBeenCalled();
  });
  it.each(["", "   "])("rejects absent or blank named intake workspace (%j)", async selection => {
    const response = await interaction(request("interactions", payload, selection));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "invalid_workspace" } });
    expect(mocks.getCurrentWorkspace).not.toHaveBeenCalled();
    expect(mocks.forwardWorkspaceEdge).not.toHaveBeenCalled();
  });
  it("rejects missing workspace instead of choosing the first membership", async () => {
    const response = await interaction(new Request("https://app.quincestone.com/api/interactions/run", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
    }));
    expect(response.status).toBe(400);
    expect(mocks.getCurrentWorkspace).not.toHaveBeenCalled();
  });
  it("delegates customer identity to the atomic runtime without direct customer reads or writes", async () => {
    expect((await interaction(request("interactions", { ...payload, email: " QA@Example.Invalid " }))).status).toBe(200);
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.forwardWorkspaceEdge).toHaveBeenCalledWith(expect.objectContaining({
      workspaceId: "workspace-b", customer: { full_name: payload.full_name, email: payload.email },
      idempotencyKey: payload.idempotency_key,
    }));
  });
  it("fails closed before contacting an unverified atomic runtime", async () => {
    vi.stubEnv("EDGE_ATOMIC_CUSTOMER_INTAKE_ENABLED", "");
    const response = await interaction(request("interactions"));
    expect(response.status).toBe(503);
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.forwardWorkspaceEdge).not.toHaveBeenCalled();
  });
  it("rejects ambiguous customer email before runtime or database calls", async () => {
    expect((await interaction(request("interactions", { ...payload, email: "a@b@c.example" }))).status).toBe(400);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
});
