import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const { verifyOtp, getUser, signOut } = vi.hoisted(() => ({ verifyOtp: vi.fn(), getUser: vi.fn(), signOut: vi.fn() }));
vi.mock("../../lib/supabase/server", () => ({
  createClient: async () => ({ auth: { verifyOtp, getUser, signOut } }),
}));

const origin = "https://app.quincestone.com";
const url = origin + "/verify-recovery";
const email = "qa@example.com";
const token = "01234567";
const form = "email=" + encodeURIComponent(email) + "&token=" + token;
const post = (body = form, headers: Record<string, string> = {}) =>
  new Request(url, {
    method: "POST",
    headers: { origin, "content-type": "application/x-www-form-urlencoded", ...headers },
    body,
  });

beforeEach(() => {
  vi.resetAllMocks();
  getUser.mockResolvedValue({ data: { user: null }, error: { name: "AuthSessionMissingError" } });
  verifyOtp.mockResolvedValue({ data: { session: {}, user: { email } }, error: null });
  signOut.mockResolvedValue({ error: null });
});

describe("App-hosted password recovery", () => {
  it("renders a confirmation without consuming any email code", async () => {
    const result = GET();
    expect(result.status).toBe(200);
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(result.headers.get("referrer-policy")).toBe("no-referrer");
    const html = await result.text();
    expect(html).toContain('name="email"');
    expect(html).toContain('name="token"');
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("redeems a valid email-bound code with a same-origin POST", async () => {
    const result = await POST(post());
    expect(result.status).toBe(303);
    expect(result.headers.get("location")).toBe("/update-password?next=%2Faccount");
    expect(verifyOtp).toHaveBeenCalledTimes(1);
    expect(verifyOtp).toHaveBeenCalledWith({ email, token, type: "recovery" });
  });

  it.each(["012345", "01234567", "0123456789"])("accepts provider-supported code length: %s", async (code) => {
    const result = await POST(post("email=" + encodeURIComponent(email) + "&token=" + code));
    expect(result.status).toBe(303);
    expect(verifyOtp).toHaveBeenCalledWith({ email, token: code, type: "recovery" });
  });

  it("accepts no-referrer form only with same-origin Fetch Metadata", async () => {
    expect((await POST(post(undefined, { origin: "null", "sec-fetch-site": "same-origin" }))).status).toBe(303);
    expect(verifyOtp).toHaveBeenCalledTimes(1);
  });

  const rejectedHeaders: Record<string, string>[] = [{ origin: "https://evil.invalid" }, { origin: "null" }, { "sec-fetch-site": "cross-site" }];
  it.each(rejectedHeaders)("rejects cross-origin requests", async (headers) => {
    expect((await POST(post(undefined, headers))).status).toBe(403);
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it.each(["", "email=invalid&token=123456", "email=qa%40example.com&token=12345", "email=qa%40example.com&token=01234567890", "email=qa%40example.com&token=abcd1234", form + "&token=999999", form + "&email=other%40example.com", form + "&padding=" + "a".repeat(2049)])("does not redeem malformed, duplicate or oversized forms", async (body) => {
    const result = await POST(post(body));
    expect(result.headers.get("location")).toContain("/forgot-password");
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("refuses replacing a different authenticated account", async () => {
    getUser.mockResolvedValue({ data: { user: { email: "other@example.com" } }, error: null });
    expect((await POST(post())).status).toBe(409);
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });

  it("fails closed if the existing session lookup failed for a reason other than no session", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { name: "AuthRetryableFetchError" } });
    expect((await POST(post())).headers.get("location")).toContain("/forgot-password");
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("requires a returned matching identity and non-null session", async () => {
    verifyOtp.mockResolvedValue({ data: { session: {}, user: { email: "other@example.com" } }, error: null });
    expect((await POST(post())).headers.get("location")).toContain("/forgot-password");
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    verifyOtp.mockResolvedValue({ data: { session: null, user: { email } }, error: null });
    expect((await POST(post())).headers.get("location")).toContain("/forgot-password");
  });

  it("handles expired provider verification without leaking the recovery code", async () => {
    verifyOtp.mockResolvedValue({ data: { session: null, user: null }, error: { message: "invalid token" } });
    expect((await POST(post())).headers.get("location")).toBe("/forgot-password?next=%2Faccount&error=expired");
  });
});
