import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const { exchange } = vi.hoisted(() => ({ exchange: vi.fn() }));
vi.mock("../../lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: exchange } }),
}));
const origin = "https://app.quincestone.com";
const request = (query: string) => new Request(origin + "/callback?" + query);

beforeEach(() => {
  vi.resetAllMocks();
  const user = { id: "fixture-user" };
  exchange.mockResolvedValue({ data: { user, session: { user } }, error: null });
});

describe("PKCE callback authority", () => {
  it.each(["", "&purpose=recovery"])("never grants a destination without a code (%s)", async (purpose) => {
    const result = await GET(request("next=/account/orders" + purpose));
    expect(result.headers.get("location")).toContain("error=");
    expect(exchange).not.toHaveBeenCalled();
  });
  it.each(["", "&purpose=recovery"])("never grants a destination without provider session (%s)", async (purpose) => {
    exchange.mockResolvedValue({ data: { session: null, user: null }, error: null });
    const result = await GET(request("code=fixture&next=/account/orders" + purpose));
    expect(result.headers.get("location")).toContain("error=");
    expect(exchange).toHaveBeenCalledTimes(1);
  });
  it("rejects inconsistent session identity", async () => {
    exchange.mockResolvedValue({ data: { session: { user: { id: "other" } }, user: { id: "fixture" } }, error: null });
    expect((await GET(request("code=fixture&purpose=recovery"))).headers.get("location")).toContain("error=expired");
  });
  it("handles provider exceptions without exposing the code", async () => {
    exchange.mockRejectedValue(new Error("fixture"));
    expect((await GET(request("code=fixture&purpose=recovery"))).headers.get("location")).toBe("/forgot-password?next=%2Faccount&error=expired");
  });
  it("preserves only validated destinations following a provider exchange", async () => {
    expect((await GET(request("code=fixture&next=/account/orders"))).headers.get("location")).toBe("/account/orders");
    expect((await GET(request("code=fixture&next=https://evil.invalid"))).headers.get("location")).toBe("/account");
    const result = await GET(request("code=fixture&purpose=recovery&next=/account/orders"));
    expect(result.headers.get("location")).toBe("/update-password?next=%2Faccount%2Forders");
    expect(result.headers.get("referrer-policy")).toBe("no-referrer");
  });
});
