import { afterEach, describe, expect, it, vi } from "vitest";
import { submit } from "../src/lib/submissions";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("../src/lib/supabase", () => ({ isSupabaseConfigured: true, supabase: { rpc } }));

const payload = { name: "Synthetic prospect", email: "fixture@example.com", message: "Synthetic legacy submission", company_site: "" };
const reference = "11111111-1111-4111-8111-111111111111";
afterEach(() => { rpc.mockReset(); });

describe("public submission contract", () => {
  it.each(["assessment_requests", "implementation_applications", "contact_messages"] as const)("accepts a confirmed reference for %s", async (kind) => {
    rpc.mockResolvedValue({ data: reference, error: null });
    expect(await submit(kind, payload)).toEqual({ ok: true, reference });
    expect(rpc).toHaveBeenCalledWith("submit_public_form", { submission_kind: kind, payload });
  });
  it.each([null, "", "null", "------------------------------------"])("does not claim persistence for %s", async (data) => {
    rpc.mockResolvedValue({ data, error: null });
    expect((await submit("assessment_requests", payload)).ok).toBe(false);
  });
  it("recognizes rate limits and network errors", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "PT429" } }).mockRejectedValueOnce(new Error("offline"));
    expect(await submit("contact_messages", payload)).toMatchObject({ ok: false, reason: "failed", message: expect.stringContaining("intake limit") });
    expect((await submit("contact_messages", payload)).ok).toBe(false);
  });
});
