import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAuthorizedBusinessBySlug } from "./account-businesses";
import { getBusinessContext } from "./business-context";
import { createClient } from "@/lib/supabase/server";
import { getStorefrontStudio, saveStorefrontDraft } from "./storefront-drafts";
import { parseStorefrontDraft } from "./storefront-draft-contract";

vi.mock("./account-businesses", () => ({ getAuthorizedBusinessBySlug: vi.fn() }));
vi.mock("./business-context", () => ({ getBusinessContext: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const authority = { user: { id: "user-a" }, workspace: { id: "workspace-a", slug: "alpha", name: "Alpha" }, role: "owner" };
const profile = { workspace_id: "workspace-a", description: "Business description", offerings: ["Repairs"], primary_customers: "Private", operating_region: "Lagos", website: null, updated_at: "2026-12-29T00:00:00Z" };
function form(revision = "0", template = "editorial") {
  const f = new FormData();
  f.set("template", template); f.set("headline", " Alpha "); f.set("introduction", " Our business description "); f.set("expectedRevision", revision);
  return f;
}
function mockAuthority(role = "owner") {
  vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue({ ...authority, role } as Awaited<ReturnType<typeof getAuthorizedBusinessBySlug>>);
}
function mockWrite(data: unknown, error: unknown = null) {
  const insert = vi.fn().mockReturnValue({ select: () => ({ single: async () => ({ data, error }) }) });
  vi.mocked(createClient).mockResolvedValue({ from: vi.fn().mockReturnValue({ insert }) } as unknown as Awaited<ReturnType<typeof createClient>>);
  return insert;
}

describe("private storefront Studio", () => {
  beforeEach(() => {
    vi.resetAllMocks(); vi.stubEnv("QS_STOREFRONT_DRAFTS_ENABLED", "true");
    mockAuthority(); vi.mocked(getBusinessContext).mockResolvedValue(profile);
  });
  afterEach(() => vi.unstubAllEnvs());
  it("validates normalized payload and rejects version and template forgery", () => {
    expect(parseStorefrontDraft(form())).toEqual({ template: "editorial", headline: "Alpha", introduction: "Our business description", expectedRevision: 0 });
    for (const v of ["-1", "1.5", "01", "2147483647", "1e2", ""]) expect(() => parseStorefrontDraft(form(v))).toThrow();
    expect(() => parseStorefrontDraft(form("0", "published"))).toThrow();
  });
  it("does not read or write when workspace authorization fails", async () => {
    vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue(null);
    expect(await getStorefrontStudio("other")).toEqual({ kind: "denied" });
    expect(await saveStorefrontDraft("other", form())).toEqual({ kind: "denied" });
    expect(getBusinessContext).not.toHaveBeenCalled(); expect(createClient).not.toHaveBeenCalled();
  });
  it("is disabled by default before data access", async () => {
    vi.stubEnv("QS_STOREFRONT_DRAFTS_ENABLED", "");
    expect(await getStorefrontStudio("alpha")).toEqual({ kind: "disabled" });
    expect(await saveStorefrontDraft("alpha", form())).toEqual({ kind: "disabled" });
    expect(createClient).not.toHaveBeenCalled(); expect(getBusinessContext).not.toHaveBeenCalled();
  });
  it("denies non-administrative changes", async () => {
    mockAuthority("member");
    expect(await saveStorefrontDraft("alpha", form())).toEqual({ kind: "denied" });
    expect(createClient).not.toHaveBeenCalled();
  });
  it("requires a persisted business profile", async () => {
    vi.mocked(getBusinessContext).mockResolvedValue(null);
    expect(await saveStorefrontDraft("alpha", form())).toEqual({ kind: "setup-required" });
    expect(createClient).not.toHaveBeenCalled();
  });
  it("uses authorized workspace, ignores injected authority/publication fields, and requires a returned revision", async () => {
    const insert = mockWrite({ revision: 2 });
    const f = form("1"); f.set("workspace_id", "workspace-b"); f.set("created_by", "other"); f.set("published", "true");
    expect(await saveStorefrontDraft("alpha", f)).toEqual({ kind: "saved", revision: 2 });
    expect(insert).toHaveBeenCalledExactlyOnceWith({ workspace_id: "workspace-a", revision: 2, template: "editorial", headline: "Alpha", introduction: "Our business description" });
  });
  it.each(["23505", "40001"])("returns conflict without a false success: %s", async code => {
    mockWrite(null, { code }); expect(await saveStorefrontDraft("alpha", form())).toEqual({ kind: "conflict" });
  });
  it("does not infer persistence from empty or mismatched response", async () => {
    mockWrite(null); expect(await saveStorefrontDraft("alpha", form())).toEqual({ kind: "unavailable" });
    mockWrite({ revision: 99 }); expect(await saveStorefrontDraft("alpha", form())).toEqual({ kind: "unavailable" });
  });
  it("reads only authorized workspace and omits private customer context", async () => {
    const limit = vi.fn().mockResolvedValue({ data: [], error: null });
    const order = vi.fn().mockReturnValue({ limit });
    const eq = vi.fn().mockReturnValue({ order });
    vi.mocked(createClient).mockResolvedValue({ from: () => ({ select: () => ({ eq }) }) } as unknown as Awaited<ReturnType<typeof createClient>>);
    expect(await getStorefrontStudio("alpha")).toEqual({ kind: "ready", business: { name: "Alpha", slug: "alpha" }, canEdit: true, profile: { description: profile.description, offerings: profile.offerings }, revisions: [] });
    expect(eq).toHaveBeenCalledWith("workspace_id", "workspace-a"); expect(order).toHaveBeenCalledWith("revision", { ascending: false }); expect(limit).toHaveBeenCalledWith(20);
  });
});
