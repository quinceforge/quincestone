import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/explicit-workspace-authority", () => ({ getAuthorizedWorkspaceBySlug: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/edge-installations", () => ({
  canManageEdge: (role: string) => role === "owner" || role === "admin",
  normalizeAllowedOrigins: (input: unknown) => Array.isArray(input) && input.every(x => typeof x === "string" && x.startsWith("https://")) ? input : null,
}));
import { GET, POST } from "./route";
import { getAuthorizedWorkspaceBySlug } from "@/lib/explicit-workspace-authority";
import { createClient } from "@/lib/supabase/server";

const url = (slug?: string) => "https://app.quincestone.com/api/edge/installations" + (slug ? `?workspace=${encodeURIComponent(slug)}` : "");
const context = (role: string) => ({ role, user: { id: "u1" }, workspace: { id: "w1", slug: "business-one", name: "One" } });
beforeEach(() => vi.resetAllMocks());

describe("explicitly scoped Edge installations", () => {
  it("refuses a missing workspace before any database call", async () => {
    const response = await GET(new Request(url()));
    expect(response.status).toBe(401);
    expect(getAuthorizedWorkspaceBySlug).not.toHaveBeenCalled();
    expect(createClient).not.toHaveBeenCalled();
  });
  it("refuses an unauthorized workspace without a database query", async () => {
    vi.mocked(getAuthorizedWorkspaceBySlug).mockResolvedValue(null);
    const response = await GET(new Request(url("other-business")));
    expect(response.status).toBe(401);
    expect(createClient).not.toHaveBeenCalled();
  });
  it("scopes installation reads to the verified workspace", async () => {
    vi.mocked(getAuthorizedWorkspaceBySlug).mockResolvedValue(context("member") as never);
    const eq = vi.fn(() => ({ order: async () => ({ data: [], error: null }) }));
    vi.mocked(createClient).mockResolvedValue({ from: () => ({ select: () => ({ eq }) }) } as never);
    const response = await GET(new Request(url("business-one")));
    expect(response.status).toBe(200);
    expect(eq).toHaveBeenCalledWith("workspace_id", "w1");
    expect((await response.json()).canManage).toBe(false);
  });
  it("prevents members from creating installations", async () => {
    vi.mocked(getAuthorizedWorkspaceBySlug).mockResolvedValue(context("member") as never);
    const response = await POST(new Request(url("business-one"), { method: "POST", body: "{}" }));
    expect(response.status).toBe(403);
    expect(createClient).not.toHaveBeenCalled();
  });
  it("rejects invalid installation origins before mutation", async () => {
    vi.mocked(getAuthorizedWorkspaceBySlug).mockResolvedValue(context("owner") as never);
    const response = await POST(new Request(url("business-one"), {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Site", allowed_origins: ["http://untrusted.example"] })
    }));
    expect(response.status).toBe(400);
    expect(createClient).not.toHaveBeenCalled();
  });
});
