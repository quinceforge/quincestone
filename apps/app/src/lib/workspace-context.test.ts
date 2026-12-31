import { beforeEach, describe, expect, it, vi } from "vitest";

type Membership = { workspace_id: string; role: string; user_id: string };
const workspaces = [{ id: "a", name: "Business A", slug: "a" }, { id: "b", name: "Business B", slug: "b" }];
let user: { id: string } | null;
let memberships: Membership[];
let memberError: { message: string } | null;
let workspaceError: { message: string } | null;
let hiddenWorkspace: boolean;
let workspaceReads: number;
let membershipReads: number;
let appliedLimit: number;

function table(name: string) {
  if (name === "workspace_members") {
    membershipReads++;
    return { select: () => ({ eq: (column: string, id: string) => {
      expect(column).toBe("user_id");
      expect(id).toBe(user?.id);
      return { order: () => ({ limit: async (limit: number) => {
        appliedLimit = limit;
        return { data: memberError ? null : memberships.filter(m => m.user_id === id).slice(0, limit), error: memberError };
      } }) };
    } }) };
  }
  if (name === "workspaces") {
    workspaceReads++;
    return { select: () => ({ eq: (column: string, id: string) => {
      expect(column).toBe("id");
      return { maybeSingle: async () => ({ data: hiddenWorkspace ? null : workspaces.find(w => w.id === id) ?? null, error: workspaceError }) };
    } }) };
  }
  throw new Error("Unexpected table: " + name);
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    from: table,
  }),
}));

import { getCurrentWorkspace, getWorkspaceSelection } from "./workspace-context";
import { GET } from "../app/api/onboarding/status/route";

const a = { workspace_id: "a", role: "owner", user_id: "user-a" };
const b = { workspace_id: "b", role: "member", user_id: "user-a" };

describe("shared unscoped workspace selection", () => {
  beforeEach(() => {
    user = { id: "user-a" }; memberships = [a]; memberError = null; workspaceError = null;
    hiddenWorkspace = false; workspaceReads = 0; membershipReads = 0; appliedLimit = 0;
  });

  it("never reads tenant data without authenticated identity", async () => {
    user = null;
    expect(await getWorkspaceSelection()).toEqual({ kind: "unauthenticated" });
    expect(await getCurrentWorkspace()).toBeNull();
    expect(membershipReads).toBe(0);
    expect(workspaceReads).toBe(0);
  });

  it("distinguishes no memberships from an unavailable workspace", async () => {
    memberships = [];
    expect(await getWorkspaceSelection()).toEqual({ kind: "none" });
    expect(workspaceReads).toBe(0);
  });

  it("preserves exactly one authorized membership and its role", async () => {
    expect(await getWorkspaceSelection()).toMatchObject({ kind: "single", context: { user: { id: "user-a" }, role: "owner", workspace: { id: "a" } } });
    expect(appliedLimit).toBe(2);
    expect(await getCurrentWorkspace()).toMatchObject({ role: "owner", workspace: { id: "a" } });
  });

  it("fails closed when more than one workspace is authorized", async () => {
    memberships = [a, b];
    expect(await getWorkspaceSelection()).toEqual({ kind: "multiple" });
    expect(await getCurrentWorkspace()).toBeNull();
    expect(appliedLimit).toBe(2);
    expect(workspaceReads).toBe(0);
  });

  it("does not infer authority from another identity's membership", async () => {
    memberships = [{ ...b, user_id: "user-b" }];
    expect(await getWorkspaceSelection()).toEqual({ kind: "none" });
    expect(workspaceReads).toBe(0);
  });

  it("fails closed after membership revocation", async () => {
    expect(await getCurrentWorkspace()).not.toBeNull();
    memberships = [];
    expect(await getCurrentWorkspace()).toBeNull();
  });

  it("fails closed on membership lookup errors", async () => {
    memberError = { message: "fixture error" };
    expect(await getWorkspaceSelection()).toEqual({ kind: "unavailable" });
    expect(await getCurrentWorkspace()).toBeNull();
    expect(workspaceReads).toBe(0);
  });

  it("does not turn a missing or unreadable workspace into onboarding", async () => {
    hiddenWorkspace = true;
    expect(await getWorkspaceSelection()).toEqual({ kind: "unavailable" });
    hiddenWorkspace = false; workspaceError = { message: "fixture error" };
    expect(await getWorkspaceSelection()).toEqual({ kind: "unavailable" });
    expect(await getCurrentWorkspace()).toBeNull();
  });

  it("does not disclose an arbitrary workspace through the onboarding API", async () => {
    memberships = [a, b];
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ workspaceId: null, selectionRequired: true });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(workspaceReads).toBe(0);
  });

  it("preserves the onboarding API's single-workspace and empty states", async () => {
    expect(await (await GET()).json()).toEqual({ workspaceId: "a", selectionRequired: false });
    memberships = [];
    expect(await (await GET()).json()).toEqual({ workspaceId: null, selectionRequired: false });
  });

  it("does not report a lookup failure as a successful empty state", async () => {
    memberError = { message: "fixture error" };
    const response = await GET();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ workspaceId: null, selectionRequired: false });
  });
});
