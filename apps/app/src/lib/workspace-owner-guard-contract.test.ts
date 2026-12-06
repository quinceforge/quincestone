import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// 20261207050100 supersedes the trigger body of 20261205091000; the behaviour is
// proven by supabase/tests/workspace_authority.sql and the concurrency suites.
const migrations = resolve(process.cwd(), "../../supabase/migrations");
const original = readFileSync(resolve(migrations, "20261205091000_guard_workspace_owner_role.sql"), "utf8");
const migration = readFileSync(resolve(migrations, "20261207050100_workspace_owner_protection.sql"), "utf8");

describe("Workspace owner role guard", () => {
  it("guards every membership write", () => {
    expect(migration).toContain("before insert or update or delete on public.workspace_members");
    expect(migration).toContain("if current_user = 'authenticated'");
  });

  it("reserves granting, changing and removing the owner role for owners", () => {
    expect(migration).toContain("new.role = 'owner'");
    expect(migration).toContain("old.role = 'owner'");
    expect(migration).toContain("private.is_workspace_owner(coalesce(new.workspace_id, old.workspace_id))");
    expect(migration).toContain("'workspace owner authority required'");
  });

  it("keeps at least one owner for every writer and pins membership identity", () => {
    expect(migration).toContain("private.workspace_has_other_owner(old.workspace_id, old.id)");
    expect(migration).toContain("'a workspace must keep at least one owner'");
    expect(migration).toContain("'workspace membership identity cannot be changed'");
  });

  it("removes direct admin inserts so membership needs consent", () => {
    expect(migration).toContain("drop policy if exists workspace_members_insert_admin on public.workspace_members");
  });

  it("does not expose the helpers to anonymous callers", () => {
    expect(migration).toContain("revoke all on function private.guard_workspace_member_roles() from public, anon");
    expect(original).toContain("revoke all on function private.workspace_has_other_owner(uuid, uuid) from public, anon");
  });
});
