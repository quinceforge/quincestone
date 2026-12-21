import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { cookieJar } = vi.hoisted(() => ({ cookieJar: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: cookieJar }) }));
import { rpc } from "./http";

beforeEach(() => {
  cookieJar.mockReturnValue([{ name: "sb-synthetic-auth-token", value: JSON.stringify(["test-token"]) }]);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fixture.invalid");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "synthetic-publishable-only");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  cookieJar.mockReset();
});

describe("Deals RPC boundary", () => {
  it("does not expose provider details from a refused command", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"code":"42501","message":"private-provider-detail"}', { status: 403 })));
    await expect(rpc("request_deal_decision", {})).rejects.toMatchObject({
      code: "42501", message: "You are not authorized to take this action on this deal.",
    });
  });
  it("maps transport and response parsing failures to an unconfirmed safe error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("private transport detail")));
    await expect(rpc("request_deal_decision", {})).rejects.toMatchObject({ status: 503, message: expect.stringMatching(/could not be confirmed/) });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("not-json-secret")));
    await expect(rpc("request_deal_decision", {})).rejects.toMatchObject({ status: 503, message: expect.stringMatching(/could not be confirmed/) });
  });
  it("refuses to send requests without the authentication token", async () => {
    cookieJar.mockReturnValue([]);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(rpc("request_deal_decision", {})).rejects.toMatchObject({ status: 401, message: "Sign in again before taking this action." });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("preserves the existing successful command payload", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('"11111111-2222-4333-8444-555555555555"'));
    vi.stubGlobal("fetch", fetchMock);
    const data = await rpc("create_deal_counteroffer", { p_value_minor: 120050 });
    expect(data).toBe("11111111-2222-4333-8444-555555555555");
    expect(fetchMock).toHaveBeenCalledWith("https://fixture.invalid/rest/v1/rpc/create_deal_counteroffer", expect.objectContaining({ method: "POST", body: '{"p_value_minor":120050}' }));
  });
});
