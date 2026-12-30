import { beforeEach, describe, expect, it, vi } from "vitest";
import { getBusinessContext } from "./business-context";
import { createClient } from "./supabase/server";
import { getBusinessInbox, getBusinessOverview } from "./business-overview";

vi.mock("./business-context", () => ({ getBusinessContext: vi.fn() }));
vi.mock("./supabase/server", () => ({ createClient: vi.fn() }));

type QueryResult = { count?: number; data?: unknown[]; error?: { message: string } };

function fixture(results: QueryResult[]) {
  const queries = results.map((result) => {
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
    };
    return Object.assign(Promise.resolve(result), query);
  });
  const from = vi.fn();
  for (const query of queries) from.mockReturnValueOnce(query);
  vi.mocked(createClient).mockResolvedValue({ from } as unknown as Awaited<ReturnType<typeof createClient>>);
  return { from, queries };
}

describe("Business Overview and Inbox reads", () => {
  beforeEach(() => vi.resetAllMocks());

  it("scopes every Overview read to the selected workspace and keeps zero distinct from query errors", async () => {
    const { queries, from } = fixture([
      { count: 0 }, { error: { message: "unavailable" } }, { data: [] }, { count: 2 },
    ]);
    vi.mocked(getBusinessContext).mockRejectedValue(new Error("unavailable"));

    await expect(getBusinessOverview("selected-business")).resolves.toEqual({
      profile: "unavailable",
      openEnquiries: 0,
      pendingReviews: null,
      recentEnquiries: [],
      activeInstallations: 2,
    });
    expect(getBusinessContext).toHaveBeenCalledWith("selected-business");
    expect(from.mock.calls.map(([table]) => table)).toEqual(["interactions", "human_reviews", "interactions", "edge_installations"]);
    for (const query of queries) expect(query.eq).toHaveBeenCalledWith("workspace_id", "selected-business");
    expect(queries[3].eq).toHaveBeenCalledWith("status", "active");
  });

  it("keeps Inbox reads and active review filters inside the selected workspace", async () => {
    const { queries, from } = fixture([{ data: [{ id: "enquiry" }] }, { data: [] }]);

    await expect(getBusinessInbox("selected-business")).resolves.toEqual({ enquiries: [{ id: "enquiry" }], reviews: [] });
    expect(from.mock.calls.map(([table]) => table)).toEqual(["interactions", "human_reviews"]);
    for (const query of queries) {
      expect(query.eq).toHaveBeenCalledWith("workspace_id", "selected-business");
      expect(query.limit).toHaveBeenCalledWith(25);
    }
    expect(queries[1].in).toHaveBeenCalledWith("status", ["pending", "in_review"]);
  });
});
