import { describe, expect, it } from "vitest";
import { resolveUnscopedWorkspace, unscopedBusinessDestination } from "./workspace-selection";

describe("unscoped workspace authority", () => {
  it("never selects an arbitrary business for a multi-workspace user", () => {
    const memberships = [{ workspace_id: "one" }, { workspace_id: "two" }];
    expect(resolveUnscopedWorkspace(memberships)).toBeNull();
    expect(unscopedBusinessDestination(memberships.length)).toBe("directory");
  });

  it("preserves the single-workspace experience", () => {
    const membership = { workspace_id: "one" };
    expect(resolveUnscopedWorkspace([membership])).toBe(membership);
    expect(unscopedBusinessDestination(1)).toBe("workspace");
  });

  it("requires onboarding without any authorized membership", () => {
    expect(resolveUnscopedWorkspace([])).toBeNull();
    expect(resolveUnscopedWorkspace(null)).toBeNull();
    expect(unscopedBusinessDestination(0)).toBe("onboarding");
  });
});
