import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAuthorizedBusinessBySlug } from "./account-businesses";
import { getBusinessContext } from "./business-context";
import { getStorefrontPreview } from "./storefront-preview";

vi.mock("./account-businesses", () => ({ getAuthorizedBusinessBySlug: vi.fn() }));
vi.mock("./business-context", () => ({ getBusinessContext: vi.fn() }));

const authority = { user: { id: "user-a" }, workspace: { id: "workspace-a", slug: "alpha", name: "Alpha" }, role: "owner" };
const context = { workspace_id: "workspace-a", description: "A real business profile", offerings: ["Repairs"], operating_region: "Lagos", primary_customers: "Private customer targeting", website: "https://example.test", updated_at: "2026-12-29" };

describe("private storefront projection", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue(authority as Awaited<ReturnType<typeof getAuthorizedBusinessBySlug>>);
    vi.mocked(getBusinessContext).mockResolvedValue(context);
  });

  it("fails closed before reading business context for denied access", async () => {
    vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue(null);
    expect(await getStorefrontPreview("beta")).toEqual({ kind: "denied" });
    expect(getBusinessContext).not.toHaveBeenCalled();
  });

  it("loads only the authorized workspace and projects fields explicitly", async () => {
    const result = await getStorefrontPreview("alpha");
    expect(getAuthorizedBusinessBySlug).toHaveBeenCalledWith("alpha");
    expect(getBusinessContext).toHaveBeenCalledExactlyOnceWith("workspace-a");
    expect(result).toEqual({ kind: "preview", business: { name: "Alpha", slug: "alpha" }, canEdit: true, description: context.description, offerings: ["Repairs"], region: "Lagos" });
    expect(JSON.stringify(result)).not.toContain("Private customer targeting");
    expect(JSON.stringify(result)).not.toContain("workspace-a");
  });

  it.each(["owner", "admin", "member", "viewer"])("limits profile editing to owner/admin: %s", async (role) => {
    vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue({ ...authority, role } as Awaited<ReturnType<typeof getAuthorizedBusinessBySlug>>);
    expect(await getStorefrontPreview("alpha")).toMatchObject({ canEdit: role === "owner" || role === "admin" });
  });

  it("differentiates a missing profile from a loaded storefront", async () => {
    vi.mocked(getBusinessContext).mockResolvedValue(null);
    expect(await getStorefrontPreview("alpha")).toEqual({ kind: "setup-required", business: { name: "Alpha", slug: "alpha" }, canEdit: true });
  });

  it("does not present a database failure as an empty profile", async () => {
    vi.mocked(getBusinessContext).mockRejectedValue(new Error("Business context could not be loaded."));
    await expect(getStorefrontPreview("alpha")).rejects.toThrow("Business context could not be loaded.");
  });
});
