import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/explicit-workspace-authority", () => ({ getAuthorizedWorkspaceBySlug: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/edge-installations", () => ({
  canManageEdge: (role: string) => role === "owner" || role === "admin",
  normalizeAllowedOrigins: (input: unknown) => Array.isArray(input) && input.every(x => typeof x === "string" && x.startsWith("https://")) ? input : null,
}));
import { PATCH } from "./route";
import { getAuthorizedWorkspaceBySlug } from "@/lib/explicit-workspace-authority";
import { createClient } from "@/lib/supabase/server";

const url = "https://app.quincestone.com/api/edge/installations/install-2?workspace=business-one";
const request = () => new Request(url, {
  method: "PATCH", headers: { "content-type": "application/json" },
  body: JSON.stringify({ status: "disabled" })
});
const params = { params: Promise.resolve({ id: "install-2" }) };
const context = (role: string) => ({ role, user: { id: "u1" }, workspace: { id: "w1", slug: "business-one" } });

beforeEach(() => vi.resetAllMocks());

describe("workspace-scoped Edge installation mutation", () => {
  it("denies an unauthorized workspace before database access", async () => {
    vi.mocked(getAuthorizedWorkspaceBySlug).mockResolvedValue(null);
    expect((await PATCH(request(), params)).status).toBe(401);
    expect(createClient).not.toHaveBeenCalled();
  });
  it("denies ordinary members before mutation", async () => {
    vi.mocked(getAuthorizedWorkspaceBySlug).mockResolvedValue(context("member") as never);
    expect((await PATCH(request(), params)).status).toBe(403);
    expect(createClient).not.toHaveBeenCalled();
  });
  it("requires both installation ID and authorized workspace ID for updates", async () => {
    vi.mocked(getAuthorizedWorkspaceBySlug).mockResolvedValue(context("admin") as never);
    const eq = vi.fn();
    const chain: Record<string, unknown> = {};
    chain.eq = eq.mockImplementation(() => chain);
    chain.select = vi.fn(() => chain);
    chain.maybeSingle = vi.fn(async () => ({ data: null, error: null }));
    vi.mocked(createClient).mockResolvedValue({
      from: () => ({ update: () => chain })
    } as never);
    const response = await PATCH(request(), params);
    expect(response.status).toBe(404);
    expect(eq).toHaveBeenCalledWith("id", "install-2");
    expect(eq).toHaveBeenCalledWith("workspace_id", "w1");
  });
});
