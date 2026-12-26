import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const { exchangeCodeForSession } = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn() }));
vi.mock("../../lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession } }),
}));

const request = (query: string) => new Request("https://app.quincestone.com/callback?" + query);
const user = { id: "fixture-user" };

beforeEach(() => {
  vi.resetAllMocks();
  exchangeCodeForSession.mockResolvedValue({ data: { session: { user }, user }, error: null });
});

describe("App PKCE callback", () => {
  it.each(["", "&purpose=recovery"])("requires a code regardless of caller-selected purpose: %s", async (purpose) => {
    const response = await GET(request("next=%2Faccount%2Forders" + purpose));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(purpose
      ? "/forgot-password?next=%2Faccount%2Forders&error=expired"
      : "/sign-in?next=%2Faccount%2Forders&error=missing_callback_code");
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it.each(["", "&purpose=recovery"])("never treats a provider error as success: %s", async (purpose) => {
    exchangeCodeForSession.mockResolvedValue({ data: { session: null, user: null }, error: { message: "invalid code" } });
    const response = await GET(request("code=fixture&next=%2Faccount" + purpose));
    expect(response.headers.get("location")).toContain(purpose ? "/forgot-password?" : "/sign-in?");
    expect(exchangeCodeForSession).toHaveBeenCalledWith("fixture");
  });

  it.each([
    { session: null, user },
    { session: { user }, user: null },
    { session: { user: { id: "other-user" } }, user },
  ])("rejects an incomplete or inconsistent provider receipt", async (data) => {
    exchangeCodeForSession.mockResolvedValue({ data, error: null });
    const response = await GET(request("code=fixture&purpose=recovery&next=%2Faccount"));
    expect(response.headers.get("location")).toBe("/forgot-password?next=%2Faccount&error=expired");
  });

  it("preserves the validated destination only after a complete exchange", async () => {
    const response = await GET(request("code=fixture&next=%2Fbusiness%2Facme%2Finbox"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/business/acme/inbox");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("routes recovery to the password page only after a complete exchange", async () => {
    const response = await GET(request("code=fixture&purpose=recovery&next=%2Faccount%2Forders"));
    expect(response.headers.get("location")).toBe("/update-password?next=%2Faccount%2Forders");
  });

  it("does not redirect to a foreign origin after successful exchange", async () => {
    const response = await GET(request("code=fixture&next=https%3A%2F%2Fevil.invalid"));
    expect(response.headers.get("location")).toBe("/account");
  });
});
