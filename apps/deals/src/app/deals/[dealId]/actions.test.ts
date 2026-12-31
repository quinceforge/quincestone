import { beforeEach, describe, expect, it, vi } from "vitest";
import { DealCommandError, parseCommandError } from "@/lib/supabase/command-error";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/http", () => ({ rpc: (...args: unknown[]) => rpc(...args) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { acceptOffer, createCounteroffer, proposeDeal } = await import("./actions");

const form = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

beforeEach(() => { rpc.mockReset(); });

describe("createCounteroffer", () => {
  it("names the offer and version the user saw, in minor units", async () => {
    rpc.mockResolvedValue("offer-2");
    const result = await createCounteroffer("deal-1", "offer-1", 1, {}, form({ value: "1,200.50", currency: "USD", summary: "Counter" }));
    expect(result.success).toBeDefined();
    expect(rpc).toHaveBeenCalledWith("create_deal_counteroffer", {
      p_deal_id: "deal-1", p_counters_offer_id: "offer-1", p_counters_version: 1,
      p_value_minor: 120050, p_currency: "USD", p_summary: "Counter", p_expires_at: null,
    });
  });

  it("refuses invalid amounts without calling the database", async () => {
    for (const value of ["-1", "1,2", "1e2", "1.001", "abc", "99999999999999999"]) {
      expect((await createCounteroffer("deal-1", "offer-1", 1, {}, form({ value }))).error).toBeDefined();
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("explains a stale version instead of echoing the database", async () => {
    rpc.mockRejectedValue(parseCommandError(400, JSON.stringify({ code: "40001", message: "The offer changed since you viewed it." })));
    const result = await createCounteroffer("deal-1", "offer-1", 1, {}, form({ value: "10" }));
    expect(result.error).toMatch(/changed since you opened it/);
  });
});

describe("acceptOffer", () => {
  it("sends the exact offer id and expected version", async () => {
    rpc.mockResolvedValue("offer-3");
    const result = await acceptOffer("deal-1", "offer-3", 3, {}, form({}));
    expect(result.success).toMatch(/Version 3 accepted/);
    expect(rpc).toHaveBeenCalledWith("accept_deal_offer", { p_offer_id: "offer-3", p_expected_version: 3 });
  });

  it("refuses a missing or non-integer version without calling the database", async () => {
    expect((await acceptOffer("deal-1", "offer-3", 2.5, {}, form({}))).error).toBeDefined();
    expect((await acceptOffer("deal-1", "", 1, {}, form({}))).error).toBeDefined();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("maps an authority refusal to a plain message", async () => {
    rpc.mockRejectedValue(new DealCommandError("Deal Graph write failed (403): Only the counterparty may accept this offer.", 403, "42501"));
    expect((await acceptOffer("deal-1", "offer-3", 3, {}, form({}))).error).toBe("You are not authorized to take this action on this deal.");
  });
});

describe("proposeDeal", () => {
  it("calls the propose command for the deal", async () => {
    rpc.mockResolvedValue("deal-1");
    expect((await proposeDeal("deal-1", {}, form({}))).success).toBeDefined();
    expect(rpc).toHaveBeenCalledWith("propose_deal", { p_deal_id: "deal-1" });
  });

  it("maps proposal state errors without leaking provider messages", async () => {
    rpc.mockRejectedValue(parseCommandError(400, JSON.stringify({ code: "55000", message: "Resolve open authority decisions before proposing." })));
    expect((await proposeDeal("deal-1", {}, form({}))).error).toMatch(/Review the latest deal/);
  });
});

describe("parseCommandError", () => {
  it("keeps the SQLSTATE from a PostgREST body and tolerates plain text", () => {
    const parsed = parseCommandError(409, JSON.stringify({ code: "40001", message: "changed" }));
    expect(parsed.code).toBe("40001");
    expect(parsed.status).toBe(409);
    expect(parsed.message).toBe("Deal Graph write failed (409): changed");
    const plain = parseCommandError(502, "Bad gateway");
    expect(plain.code).toBeNull();
    expect(plain.message).toBe("Deal Graph write failed (502): Bad gateway");
  });
});
