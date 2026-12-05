import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "../../supabase/migrations/20261205091000_guard_workspace_owner_role.sql"),
  "utf8",
);

describe("Workspace owner role guard", () => {
  it("guards every direct membership write made through the Data API", () => {
    expect(migration).toContain("before insert or update or delete on public.workspace_members");
    expect(migration).toContain("if current_user <> 'authenticated' then");
  });

  it("reserves granting, changing and removing the owner role for owners", () => {
    expect(migration).toContain("new.role = 'owner'");
    expect(migration).toContain("old.role = 'owner'");
    expect(migration).toContain("private.is_workspace_owner(coalesce(new.workspace_id, old.workspace_id))");
    expect(migration).toContain("'workspace owner authority required'");
  });

  it("keeps at least one owner and pins membership identity", () => {
    expect(migration).toContain("private.workspace_has_other_owner(old.workspace_id, old.id)");
    expect(migration).toContain("'workspace membership identity cannot be changed'");
  });

  it("does not expose the helpers to anonymous callers", () => {
    expect(migration).toContain("revoke all on function private.is_workspace_owner(uuid) from public, anon");
    expect(migration).toContain("revoke all on function private.workspace_has_other_owner(uuid, uuid) from public, anon");
  });
});
