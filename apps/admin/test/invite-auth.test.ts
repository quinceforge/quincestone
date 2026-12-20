import { describe, expect, it, vi } from "vitest";
import { authorizeAdminEntry, attemptAdminSignOut } from "../src/lib/invite-auth";

const account = { id: "fixture-only", email_confirmed_at: "2026-01-01T00:00:00Z" };
const deps = () => ({
  authenticate: vi.fn(async () => account),
  isOperator: vi.fn(async () => true),
  clearSession: vi.fn(async () => {}),
});

describe("invite-only Admin entry", () => {
  it("allows a confirmed identity only after live operator authority", async () => {
    const d = deps();
    expect(await authorizeAdminEntry(" OWNER@example.com ", "test password", d)).toBe(true);
    expect(d.authenticate).toHaveBeenCalledWith("owner@example.com", "test password");
    expect(d.isOperator).toHaveBeenCalledWith(account.id);
    expect(d.clearSession).not.toHaveBeenCalled();
  });

  it("denies ordinary authenticated identities and clears new sessions", async () => {
    const d = deps(); d.isOperator.mockResolvedValue(false);
    expect(await authorizeAdminEntry("user@example.com", "test password", d)).toBe(false);
    expect(d.clearSession).toHaveBeenCalledOnce();
  });

  it("denies unconfirmed identities without consulting operator authority", async () => {
    const d = deps(); d.authenticate.mockResolvedValue({ ...account, email_confirmed_at: "" });
    expect(await authorizeAdminEntry("user@example.com", "test password", d)).toBe(false);
    expect(d.isOperator).not.toHaveBeenCalled();
    expect(d.clearSession).toHaveBeenCalledOnce();
  });

  it("fails closed for RPC failure", async () => {
    const d = deps(); d.isOperator.mockRejectedValue(new Error("provider unavailable"));
    expect(await authorizeAdminEntry("user@example.com", "test password", d)).toBe(false);
    expect(d.clearSession).toHaveBeenCalledOnce();
  });

  it("never authenticates malformed inputs", async () => {
    const d = deps();
    expect(await authorizeAdminEntry("not-email", "password", d)).toBe(false);
    expect(await authorizeAdminEntry("user@example.com", "", d)).toBe(false);
    expect(d.authenticate).not.toHaveBeenCalled();
  });
});

describe("Admin local sign-out", () => {
  it("reports confirmed success", async () => {
    expect(await attemptAdminSignOut(async () => ({ error: null }))).toBe(true);
  });
  it("does not report success for returned provider errors or exceptions", async () => {
    expect(await attemptAdminSignOut(async () => ({ error: new Error("offline") }))).toBe(false);
    expect(await attemptAdminSignOut(async () => { throw new Error("offline"); })).toBe(false);
  });
});
