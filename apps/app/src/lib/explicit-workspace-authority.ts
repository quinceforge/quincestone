import { createClient } from "@/lib/supabase/server";

/** Explicitly scope a Business API request to an authorized workspace slug.
 * The slug is a locator, never authority; membership is checked on the server.
 */
export function validWorkspaceSlug(slug: string): boolean {
  return slug.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

export async function getAuthorizedWorkspaceBySlug(slug: string) {
  if (!validWorkspaceSlug(slug)) return null;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return null;
  const { data: workspace, error: workspaceError } = await supabase
    .from("workspaces").select("id,name,slug").eq("slug", slug).maybeSingle();
  if (workspaceError || !workspace) return null;
  const { data: membership, error: membershipError } = await supabase
    .from("workspace_members").select("role").eq("workspace_id", workspace.id)
    .eq("user_id", user.id).maybeSingle();
  if (membershipError || !membership) return null;
  return { user, workspace, role: membership.role };
}
