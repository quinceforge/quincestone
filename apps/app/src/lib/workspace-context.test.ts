import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAuthorizedBusinessBySlug } from "./account-businesses";
import { workspaceApiPath } from "./business-navigation";
import { createClient } from "./supabase/server";
import { getCurrentWorkspace } from "./workspace-context";

vi.mock("./account-businesses", () => ({ getAuthorizedBusinessBySlug: vi.fn() }));
vi.mock("./supabase/server", () => ({ createClient: vi.fn() }));

describe("selected workspace routing", () => {
  beforeEach(() => vi.resetAllMocks());

  it("authorizes the selected business without resolving a default workspace", async () => {
    const context = { user: { id: "customer" }, workspace: { id: "selected", slug: "second-business", name: "Second Business" }, role: "admin" };
    vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue(context as NonNullable<Awaited<ReturnType<typeof getAuthorizedBusinessBySlug>>>);
    await expect(getCurrentWorkspace("second-business")).resolves.toBe(context);
    expect(getAuthorizedBusinessBySlug).toHaveBeenCalledWith("second-business");
    expect(createClient).not.toHaveBeenCalled();
  });

  it.each(["unauthorized-business", ""])("keeps a rejected explicit selection from falling back (%s)", async (selection) => {
    vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue(null);
    await expect(getCurrentWorkspace(selection)).resolves.toBeNull();
    expect(getAuthorizedBusinessBySlug).toHaveBeenCalledWith(selection);
    expect(createClient).not.toHaveBeenCalled();
  });

  it("rejects ambiguous unscoped workspace selection", async () => {
    const limit = vi.fn().mockResolvedValue({ data: [{ workspace_id: "one", role: "owner" }, { workspace_id: "two", role: "admin" }], error: null });
    const order = vi.fn().mockReturnValue({ limit });
    const eq = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ eq });
    const from = vi.fn().mockReturnValue({ select });
    vi.mocked(createClient).mockResolvedValue({ auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "customer" } } }) }, from } as unknown as Awaited<ReturnType<typeof createClient>>);
    await expect(getCurrentWorkspace()).resolves.toBeNull();
    expect(limit).toHaveBeenCalledWith(2);
    expect(from).toHaveBeenCalledTimes(1);
  });

  it("carries the workspace in requests and preserves the legacy path when absent", () => {
    expect(workspaceApiPath("/api/interactions/run", "second-business")).toBe("/api/interactions/run?workspace=second-business");
    expect(workspaceApiPath("/api/interactions/run")).toBe("/api/interactions/run");
    expect(workspaceApiPath("/api/interactions/run", "")).toBe("/api/interactions/run?workspace=");
  });
});
