import { getAuthorizedBusinessBySlug } from "./account-businesses";
import { createClient } from "./supabase/server";

export async function getCurrentWorkspace(slug?: string) {
  if (slug !== undefined) return getAuthorizedBusinessBySlug(slug);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: memberships, error: membershipError } = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(2);

  // Unscoped callers may only resolve a tenant when exactly one membership
  // exists. Multi-business users must supply an explicitly authorized slug.
  if (membershipError || memberships?.length !== 1) return null;
  const membership = memberships[0];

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

export type WorkspaceContext = NonNullable<Awaited<ReturnType<typeof getCurrentWorkspace>>>;
