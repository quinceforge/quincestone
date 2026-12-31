import { getAuthorizedBusinessBySlug } from "./account-businesses";
import { createClient } from "@/lib/supabase/server";
import { resolveUnscopedWorkspace, unscopedBusinessDestination } from "./workspace-selection";

// A single source of truth for all unscoped operating and onboarding routes.
// Two rows are sufficient to distinguish an explicitly selectable business
// from an ambiguous tenant context without reading an arbitrary workspace.
export async function getWorkspaceSelection() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { kind: "unauthenticated" } as const;

  const { data: memberships, error: membershipError } = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(2);

  if (membershipError || !memberships) return { kind: "unavailable" } as const;

  const destination = unscopedBusinessDestination(memberships.length);
  if (destination === "onboarding") return { kind: "none" } as const;
  if (destination === "directory") return { kind: "multiple" } as const;

  const membership = resolveUnscopedWorkspace(memberships);
  if (!membership) return { kind: "unavailable" } as const;

  const { data: workspace, error: workspaceError } = await supabase
    .from("workspaces")
    .select("id, name, slug")
    .eq("id", membership.workspace_id)
    .maybeSingle();

  // A membership with an unreadable workspace is not a new-account state.
  if (workspaceError || !workspace) return { kind: "unavailable" } as const;

  return { kind: "single", context: { user, role: membership.role, workspace } } as const;
}

export async function getCurrentWorkspace(slug?: string) {
  if (slug !== undefined) return getAuthorizedBusinessBySlug(slug);
  const selection = await getWorkspaceSelection();
  return selection.kind === "single" ? selection.context : null;
}
