import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateRecoveryPassword } from "./actions";

const { getUser, updateUser, signOut } = vi.hoisted(() => ({
  getUser: vi.fn(), updateUser: vi.fn(), signOut: vi.fn(),
}));
vi.mock("../../lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser, updateUser, signOut } }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "qa-identity" } }, error: null });
  updateUser.mockResolvedValue({ error: null });
  signOut.mockResolvedValue({ error: null });
});

describe("server-side recovery password update", () => {
  it("rejects invalid inputs prior to authentication", async () => {
    expect(await updateRecoveryPassword("short", "short", "qa-identity")).toBe("invalid_password");
    expect(await updateRecoveryPassword("password123", "notmatching", "qa-identity")).toBe("invalid_password");
    expect(getUser).not.toHaveBeenCalled();
  });
  it("rejects a swapped or expired authenticated identity", async () => {
    expect(await updateRecoveryPassword("password123", "password123", "different-identity")).toBe("account_changed");
    expect(updateUser).not.toHaveBeenCalled();
  });
  it("updates only the verified current identity and signs out", async () => {
    expect(await updateRecoveryPassword("password123", "password123", "qa-identity")).toBe("complete");
    expect(updateUser).toHaveBeenCalledWith({ password: "password123" });
    expect(signOut).toHaveBeenCalledTimes(1);
  });
  it("does not sign out when the provider update failed", async () => {
    updateUser.mockResolvedValue({ error: { message: "update failed" } });
    expect(await updateRecoveryPassword("password123", "password123", "qa-identity")).toBe("failed");
    expect(signOut).not.toHaveBeenCalled();
  });
  it("distinguishes a completed password update with a signout failure", async () => {
    signOut.mockRejectedValue(new Error("failed"));
    expect(await updateRecoveryPassword("password123", "password123", "qa-identity")).toBe("complete_signout_failed");
  });
});
