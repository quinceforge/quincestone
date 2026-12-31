import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";
import { dealValueLabel, getAppDealRoom, listAppDeals } from "./app-deals";

vi.mock("@/lib/account-businesses", () => ({ getAuthorizedBusinessBySlug: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
const dealId = "11111111-1111-4111-8111-111111111111";
const workspaceId = "22222222-2222-4222-8222-222222222222";
const business = { kind: "business", slug: "authorized" } as const;
const personal = { kind: "personal" } as const;

function query(result: unknown) {
  const q = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), order: vi.fn(), limit: vi.fn(), maybeSingle: vi.fn() };
  q.select.mockReturnValue(q); q.eq.mockReturnValue(q); q.is.mockReturnValue(q); q.order.mockReturnValue(q);
  q.limit.mockResolvedValue(result); q.maybeSingle.mockResolvedValue(result);
  return q;
}
function setupClient(from: ReturnType<typeof vi.fn>) {
  vi.mocked(createClient).mockResolvedValue({ from, auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "actor" } }, error: null }) } } as unknown as Awaited<ReturnType<typeof createClient>>);
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("QUINCESTONE_QDE_APP_ENABLED", "true");
  vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue({ workspace: { id: workspaceId, slug: "authorized", name: "Business" }, role: "admin", user: { id: "actor" } } as Awaited<ReturnType<typeof getAuthorizedBusinessBySlug>>);
});
afterEach(() => vi.unstubAllEnvs());

describe("App Deals boundary", () => {
  it("fails closed until explicitly enabled, even if legacy links are enabled", async () => {
    vi.stubEnv("QUINCESTONE_QDE_APP_ENABLED", "");
    vi.stubEnv("QUINCESTONE_DEALS_LINKS_ENABLED", "true");
    expect(await listAppDeals(business)).toEqual({ status: "disabled" });
    expect(createClient).not.toHaveBeenCalled();
    expect(getAuthorizedBusinessBySlug).not.toHaveBeenCalled();
  });
  it("denies unauthorized workspace before querying", async () => {
    vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue(null);
    expect(await listAppDeals(business)).toEqual({ status: "denied" });
    expect(createClient).not.toHaveBeenCalled();
  });
  it("uses the authorized workspace, not caller-provided database IDs", async () => {
    const q = query({ data: [], count: 0, error: null }); const from = vi.fn().mockReturnValue(q); setupClient(from);
    expect(await listAppDeals(business)).toEqual({ status: "ready", deals: [], total: 0 });
    expect(from).toHaveBeenCalledWith("deals");
    expect(q.eq).toHaveBeenCalledWith("workspace_id", workspaceId);
    expect(q.limit).toHaveBeenCalledWith(50);
  });
  it("excludes workspace-owned deals from the personal context", async () => {
    const q = query({ data: [], count: 0, error: null }); setupClient(vi.fn().mockReturnValue(q));
    await listAppDeals(personal);
    expect(q.is).toHaveBeenCalledWith("workspace_id", null);
  });
  it("never treats a database failure as an empty portfolio", async () => {
    setupClient(vi.fn().mockReturnValue(query({ data: null, count: null, error: { code: "42501" } })));
    expect(await listAppDeals(business)).toEqual({ status: "unavailable" });
  });
  it("does not query child records if the scoped parent is not visible", async () => {
    const q = query({ data: null, error: null }); const from = vi.fn().mockReturnValue(q); setupClient(from);
    expect(await getAppDealRoom(business, dealId)).toEqual({ status: "denied" });
    expect(q.eq.mock.calls).toEqual([["id", dealId], ["workspace_id", workspaceId]]);
    expect(from.mock.calls).toEqual([["deals"]]);
  });
  it("only reads children of the verified deal and fails closed on partial errors", async () => {
    const parent = query({ data: { id: dealId }, error: null });
    const children = query({ data: [], error: null });
    const blocked = query({ data: null, error: { code: "42501" } });
    setupClient(vi.fn().mockImplementation(table => table === "deals" ? parent : table === "deal_terms" ? blocked : children));
    expect(await getAppDealRoom(business, dealId)).toEqual({ status: "unavailable" });
    expect(children.eq.mock.calls).toEqual(Array(3).fill(["deal_id", dealId]));
    expect(blocked.eq).toHaveBeenCalledWith("deal_id", dealId);
  });
  it("doesn't round unsafe integers or imply payment", () => {
    expect(dealValueLabel(1001, "USD")).toBe("USD 10.01");
    expect(dealValueLabel(999999999999999, "NGN")).toBe("NGN 9,999,999,999,999.99");
    expect(dealValueLabel(15, "JPY")).toBe("JPY 15 minor units");
    expect(dealValueLabel(Number.MAX_SAFE_INTEGER + 1, "USD")).toBe("Value unavailable");
    expect(dealValueLabel(null, "USD")).toBe("Value not set");
  });
});
