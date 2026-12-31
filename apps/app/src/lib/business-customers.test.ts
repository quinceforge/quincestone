import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";
import { getBusinessCustomerDirectory, normalizeCustomerPage } from "./business-customers";

vi.mock("@/lib/account-businesses", () => ({ getAuthorizedBusinessBySlug: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const authority = { workspace: { id: "workspace-a", name: "Business A", slug: "a" }, role: "member" };
const customers = [{ id: "customer-a", full_name: "Customer A", email: null }];

function mockQuery(result: unknown) {
  const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn() };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.order.mockReturnValue(query);
  query.range.mockResolvedValue(result);
  const from = vi.fn().mockReturnValue(query);
  vi.mocked(createClient).mockResolvedValue({ from } as unknown as Awaited<ReturnType<typeof createClient>>);
  return { from, query };
}

describe("canonical business customer directory", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue(authority as Awaited<ReturnType<typeof getAuthorizedBusinessBySlug>>);
  });

  it("denies access before making any customer query", async () => {
    vi.mocked(getAuthorizedBusinessBySlug).mockResolvedValue(null);
    expect(await getBusinessCustomerDirectory("other", "1")).toEqual({ status: "denied" });
    expect(createClient).not.toHaveBeenCalled();
  });

  it("reads only granted fields of the authorized workspace and paginates deterministically", async () => {
    const { from, query } = mockQuery({ data: customers, count: 51, error: null });
    expect(await getBusinessCustomerDirectory("a", "2")).toEqual({ status: "ready", workspaceName: "Business A", customers, total: 51, page: 2 });
    expect(getAuthorizedBusinessBySlug).toHaveBeenCalledWith("a");
    expect(from).toHaveBeenCalledWith("customers");
    expect(query.select).toHaveBeenCalledWith("id,full_name,email", { count: "exact" });
    expect(query.eq).toHaveBeenCalledWith("workspace_id", "workspace-a");
    expect(query.order.mock.calls).toEqual([["full_name"], ["id"]]);
    expect(query.range).toHaveBeenCalledWith(50, 99);
  });

  it("does not report a denied database query as an empty customer list", async () => {
    mockQuery({ data: null, count: null, error: { code: "42501" } });
    expect(await getBusinessCustomerDirectory("a", undefined)).toEqual({ status: "unavailable", workspaceName: "Business A" });
  });

  it("distinguishes a genuine empty directory", async () => {
    mockQuery({ data: [], count: 0, error: null });
    expect(await getBusinessCustomerDirectory("a", undefined)).toEqual({ status: "ready", workspaceName: "Business A", customers: [], total: 0, page: 1 });
  });

  it.each([undefined, "", "0", "-1", "2.5", "10000", ["2"]])("normalizes invalid page input %j", value => {
    expect(normalizeCustomerPage(value)).toBe(1);
  });
});
