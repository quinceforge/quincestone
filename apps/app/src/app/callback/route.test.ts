import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const { exchange, getUser } = vi.hoisted(() => ({ exchange: vi.fn(), getUser: vi.fn() }));
vi.mock("../../lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: exchange, getUser } }),
}));
const origin = "https://app.quincestone.com";
const request = (query: string) => new Request(origin + "/callback?" + query);

beforeEach(() => {
  vi.resetAllMocks();
  const user = { id: "fixture-user" };
  exchange.mockResolvedValue({ data: { user, session: { user } }, error: null });
  getUser.mockResolvedValue({ data: { user }, error: null });
});

describe("PKCE callback authority", () => {
  it.each(["", "&purpose=recovery"])("never grants a destination without a code (%s)", async (purpose) => {
    const result = await GET(request("next=/account/orders" + purpose));
    expect(result.headers.get("location")).toContain("error=");
    expect(exchange).not.toHaveBeenCalled();
  });
  it("never grants a destination without provider session", async () => {
    exchange.mockResolvedValue({ data: { session: null, user: null }, error: null });
    const result = await GET(request("code=fixture&next=/account/orders"));
    expect(result.headers.get("location")).toContain("error=");
    expect(exchange).toHaveBeenCalledTimes(1);
  });
  it("rejects inconsistent session identity", async () => {
    exchange.mockResolvedValue({ data: { session: { user: { id: "other" } }, user: { id: "fixture" } }, error: null });
    expect((await GET(request("code=fixture"))).headers.get("location")).toContain("error=callback_failed#legacy-account");
  });
  it("rejects a mismatched independently verified identity", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "different-user" } }, error: null });
    const result = await GET(request("code=fixture&next=/business/alpha"));
    expect(result.headers.get("location")).toContain("error=callback_failed");
  });
  it("rejects a failed independent identity verification", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: new Error("verification failed") });
    const result = await GET(request("code=fixture&next=/account/orders"));
    expect(result.headers.get("location")).toContain("error=callback_failed");
  });
  it("handles provider exceptions without exposing the code", async () => {
    exchange.mockRejectedValue(new Error("fixture"));
    expect((await GET(request("code=fixture"))).headers.get("location")).toBe("/sign-in?next=%2Faccount&error=callback_failed#legacy-account");
  });
  it("preserves only validated destinations following a provider exchange", async () => {
    expect((await GET(request("code=fixture&next=/account/orders"))).headers.get("location")).toBe("/account/orders");
    expect((await GET(request("code=fixture&next=https://evil.invalid"))).headers.get("location")).toBe("/account");
    const result = await GET(request("code=fixture&next=/account/orders&purpose=recovery"));
    expect(result.headers.get("location")).toBe("/account/orders");
    expect(result.headers.get("referrer-policy")).toBe("no-referrer");
  });
});
