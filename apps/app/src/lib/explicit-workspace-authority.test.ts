import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
import { getAuthorizedWorkspaceBySlug, validWorkspaceSlug } from "./explicit-workspace-authority";
import { createClient } from "@/lib/supabase/server";

describe("explicit workspace authority", () => {
  it.each(["", "../admin", "Other-Business", "a/b", "a--b", "a".repeat(101)])(
    "rejects invalid workspace locator %s", slug => {
      expect(validWorkspaceSlug(slug)).toBe(false);
    });
  it("accepts canonical workspace slugs", () => {
    expect(validWorkspaceSlug("business-one")).toBe(true);
  });
  it("refuses invalid locators before querying", async () => {
    expect(await getAuthorizedWorkspaceBySlug("../admin")).toBeNull();
    expect(createClient).not.toHaveBeenCalled();
  });
  it("denies an unauthenticated request", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: null }, error: null }) }
    } as never);
    expect(await getAuthorizedWorkspaceBySlug("business-one")).toBeNull();
  });
  it("denies a workspace without membership", async () => {
    const single = (data: unknown) => ({ maybeSingle: async () => ({ data, error: null }) });
    const workspace = { id: "w1", name: "One", slug: "business-one" };
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "u1" } }, error: null }) },
      from: (table: string) => ({
        select: () => ({ eq: () => table === "workspaces"
          ? single(workspace)
          : { eq: () => single(null) } })
      })
    } as never);
    expect(await getAuthorizedWorkspaceBySlug("business-one")).toBeNull();
  });
});
