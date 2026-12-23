import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseCommandError } from "@/lib/supabase/command-error";

const { rpc, revalidate } = vi.hoisted(() => ({ rpc: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/supabase/http", () => ({ rpc }));
vi.mock("next/cache", () => ({ revalidatePath: revalidate }));
import { createCounteroffer, requestDecision } from "./actions";

const ID = "11111111-2222-4333-8444-555555555555";
const form = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [key, value] of Object.entries(entries)) f.set(key, value);
  return f;
};
beforeEach(() => {
  rpc.mockReset();
  revalidate.mockReset();
});

describe("Deals actions safe confirmation boundary", () => {
  it("keeps the existing RPC signature and sends exact integer minor units", async () => {
    rpc.mockResolvedValue(ID);
    const result = await createCounteroffer("deal-1", {}, form({ value: "1,200.50", currency: "USD", summary: "Counter" }));
    expect(rpc).toHaveBeenCalledWith("create_deal_counteroffer", {
      p_deal_id: "deal-1", p_value_minor: 120050, p_currency: "USD", p_summary: "Counter", p_expires_at: null,
    });
    expect(result.success).toBe("Counteroffer recorded. Review its recorded version.");
    expect(revalidate).toHaveBeenCalledWith("/deals/deal-1");
  });
  it("rejects ambiguous or out-of-range money without calling the database", async () => {
    for (const value of ["1e3", "0x10", "1.234", "10,000,000,000,000.00"]) {
      expect((await createCounteroffer("deal-1", {}, form({ value }))).error).toBeDefined();
    }
    expect(rpc).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });
  it("does not report success or revalidate for unconfirmed responses", async () => {
    for (const value of [null, false, {}, "not-a-uuid"]) {
      rpc.mockResolvedValue(value);
      expect((await createCounteroffer("deal-1", {}, form({ value: "1" }))).error).toMatch(/could not be confirmed/);
      expect((await requestDecision("deal-1", {}, form({ title: "Review" }))).error).toMatch(/could not be confirmed/);
    }
    expect(revalidate).not.toHaveBeenCalled();
  });
  it("maps provider outcomes and unknown exceptions without disclosing their messages", async () => {
    rpc.mockRejectedValue(parseCommandError(400, '{"code":"40001","message":"private detail"}'));
    expect((await createCounteroffer("deal-1", {}, form({ value: "1" }))).error).toMatch(/changed since you opened/);
    rpc.mockRejectedValue(new Error("secret upstream detail"));
    const result = await requestDecision("deal-1", {}, form({ title: "Review" }));
    expect(result.error).toMatch(/could not be confirmed/);
    expect(result.error).not.toMatch(/secret upstream detail/);
    expect(revalidate).not.toHaveBeenCalled();
  });
});
