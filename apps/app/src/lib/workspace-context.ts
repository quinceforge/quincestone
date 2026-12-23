import { createClient } from "@/lib/supabase/server";
import { resolveUnscopedWorkspace } from "@/lib/workspace-selection";

export async function getCurrentWorkspace() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: memberships, error: membershipError } = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(2);

  // Never silently grant an unscoped request the context of one of several
  // businesses. The caller must first select an authorized workspace.
  if (membershipError) return null;
  const membership = resolveUnscopedWorkspace(memberships);
  if (!membership) return null;

  const { data: workspace, error: workspaceError } = await supabase
    .from("workspaces")
    .select("id, name, slug")
    .eq("id", membership.workspace_id)
    .maybeSingle();

  if (workspaceError || !workspace) return null;

  return {
    user,
    role: membership.role,
    workspace,
  };
}
