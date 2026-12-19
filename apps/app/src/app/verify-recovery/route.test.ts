import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const verifyOtp = vi.hoisted(() => vi.fn());
vi.mock("../../lib/supabase/server", () => ({
  createClient: async () => ({ auth: { verifyOtp } }),
}));

const origin = "https://app.quincestone.com";
const url = origin + "/verify-recovery";
const token = "synthetic_test_token_0123456789";
const post = (body = "token_hash=" + token, headers: Record<string, string> = {}) =>
  new Request(url, {
    method: "POST",
    headers: { origin, "content-type": "application/x-www-form-urlencoded", ...headers },
    body,
  });

beforeEach(() => {
  verifyOtp.mockReset();
  verifyOtp.mockResolvedValue({ error: null });
});

describe("App-hosted password recovery", () => {
  it("renders a confirmation without consuming the email token", async () => {
    const result = GET(new Request(url + "?token_hash=" + token));
    expect(result.status).toBe(200);
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(result.headers.get("referrer-policy")).toBe("no-referrer");
    expect(await result.text()).toContain('method="post"');
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it.each(["", "?token_hash=bad", "?token_hash=" + token + "&token_hash=" + token, "?token_hash=%22%3Cscript%3E"])("rejects missing, duplicate or malformed tokens: %s", (query) => {
    expect(GET(new Request(url + query)).headers.get("location")).toContain("/forgot-password");
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("redeems only through a same-origin POST and redirects without the token", async () => {
    const result = await POST(post());
    expect(result.status).toBe(303);
    expect(result.headers.get("location")).toBe("/update-password?next=%2Faccount");
    expect(verifyOtp).toHaveBeenCalledTimes(1);
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: token, type: "recovery" });
  });

  it("accepts a browser no-referrer form only with same-origin Fetch Metadata", async () => {
    expect((await POST(post(undefined, { origin: "null", "sec-fetch-site": "same-origin" }))).status).toBe(303);
    expect(verifyOtp).toHaveBeenCalledTimes(1);
  });

  it.each([{ origin: "https://evil.invalid" }, { origin: "null" }, { "sec-fetch-site": "cross-site" }])("rejects cross-origin requests", async (headers) => {
    expect((await POST(post(undefined, headers as Record<string, string>))).status).toBe(403);
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it.each(["token_hash=" + "a".repeat(2049), "token_hash=" + token + "&token_hash=" + token])("does not redeem oversized or duplicate forms", async (body) => {
    const result = await POST(post(body));
    expect(result.headers.get("location")).toContain("/forgot-password");
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("handles failed or expired provider verification without a token in the redirect", async () => {
    verifyOtp.mockResolvedValue({ error: { message: "invalid token" } });
    const result = await POST(post());
    expect(result.headers.get("location")).toBe("/forgot-password?next=%2Faccount&error=expired");
  });
});
