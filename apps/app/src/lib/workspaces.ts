import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace, selectWorkspace } from "@/lib/workspace-context";

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

export async function getCurrentWorkspaceMembership() {
  const context = await getCurrentWorkspace();
  if (!context) return null;
  return { workspace_id: context.workspace.id, role: context.role, workspaces: context.workspace };
}

export async function createWorkspace(name: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Authentication required.");

  const cleanName = name.trim();
  if (cleanName.length < 2 || cleanName.length > 120) {
    throw new Error("Workspace name must be between 2 and 120 characters.");
  }

  const baseSlug = slugify(cleanName);
  if (!baseSlug) throw new Error("Workspace name must contain letters or numbers.");

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const slug = attempt === 0 ? baseSlug : `${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;
    const { data: workspace, error } = await supabase
      .from("workspaces")
      .insert({ name: cleanName, slug, created_by: user.id })
      .select("id")
      .single();

    if (!error && workspace) {
      // Creation makes the caller the owner; bind this session to the new workspace.
      await selectWorkspace(workspace.id as string);
      return workspace.id as string;
    }
    if (error?.code === "23505") continue;
    if (error?.code === "42501") throw new Error("Workspace creation is not authorized for this account. Verify your email address first.");
    throw new Error(error?.message ?? "The workspace could not be created.");
  }

  throw new Error("A workspace with that name already exists.");
}
