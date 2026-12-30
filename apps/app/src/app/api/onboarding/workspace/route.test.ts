import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { WorkspaceUnavailableError } from "@/lib/workspaces";

const mocks = vi.hoisted(() => ({ createWorkspace: vi.fn() }));
vi.mock("@/lib/workspaces", () => ({
  createWorkspace: mocks.createWorkspace,
  WorkspaceUnavailableError: class extends Error {},
}));

const id = "e7000000-0000-4000-8000-000000000001";
const request = (body = '{"name":"Synthetic Business"}', headers: Record<string, string> = {}) =>
  new Request("https://app.quincestone.com/api/onboarding/workspace", {
    method: "POST", body, headers: { "content-type": "application/json", origin: "https://app.quincestone.com", ...headers },
  });

beforeEach(() => {
  mocks.createWorkspace.mockReset();
  mocks.createWorkspace.mockResolvedValue(id);
});

describe("workspace onboarding mutation boundary", () => {
  it("creates a workspace through the existing authenticated helper", async () => {
    const response = await POST(request());
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ workspaceId: id });
    expect(mocks.createWorkspace).toHaveBeenCalledExactlyOnceWith("Synthetic Business");
  });
  it.each([
    [{ origin: "https://shop.quincestone.com" }, 403],
    [{ "sec-fetch-site": "cross-site" }, 403],
    [{ "content-type": "text/plain" }, 415],
    [{ "content-length": "16385" }, 413],
  ] as [Record<string, string>, number][] )("rejects unsafe request metadata before creation (%j)", async (headers, status) => {
    expect((await POST(request(undefined, headers))).status).toBe(status);
    expect(mocks.createWorkspace).not.toHaveBeenCalled();
  });
  it.each(["null", "[]", "{", JSON.stringify({ name: "x".repeat(17000) })])("rejects invalid or oversized JSON before creation", async body => {
    expect([400, 413]).toContain((await POST(request(body))).status);
    expect(mocks.createWorkspace).not.toHaveBeenCalled();
  });
  it.each([
    ["Authentication required.", 401],
    ["Workspace creation is not authorized for this account.", 403],
    ["Workspace name must be between 2 and 120 characters.", 400],
    ["Workspace name must contain letters or numbers.", 400],
    ["A workspace with that name already exists.", 409],
  ] as const)("preserves the expected local failure contract (%s)", async (message, status) => {
    mocks.createWorkspace.mockRejectedValueOnce(new Error(message));
    expect((await POST(request())).status).toBe(status);
  });
  it("does not expose a database or network diagnostic", async () => {
    mocks.createWorkspace.mockRejectedValueOnce(new Error("private database diagnostic: not authorized"));
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: { code: "workspace_creation_unconfirmed", message: "Workspace creation could not be confirmed. Check your businesses before retrying." } });
  });
  it("does not expose an unavailable setup diagnostic", async () => {
    const failure = new WorkspaceUnavailableError();
    failure.message = "private diagnostic";
    mocks.createWorkspace.mockRejectedValueOnce(failure);
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private diagnostic");
  });
});
