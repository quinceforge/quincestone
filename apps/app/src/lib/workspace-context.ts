import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export type SelectedWorkspace = { id: string; name: string; slug: string };

export type WorkspaceSelection =
  | { status: "unauthenticated" }
  | { status: "email_unverified"; user: User }
  | { status: "none"; user: User }
  | { status: "choose"; user: User }
  | { status: "unavailable"; user: User }
  | { status: "selected"; user: User; role: string; workspace: SelectedWorkspace; mfaRequired: boolean };

type WorkspaceRow = { workspace_id: string; name: string; slug: string; role: string; mfa_required: boolean };

function selected(user: User, row: WorkspaceRow): WorkspaceSelection {
  return { status: "selected", user, role: row.role, workspace: { id: row.workspace_id, name: row.name, slug: row.slug }, mfaRequired: row.mfa_required };
}

/**
 * Resolves the workspace bound to this Supabase session. The database owns the
 * selection (public.current_workspace) and re-checks membership, verified email
 * and MFA assurance on every read, so a stale or forged choice never authorizes.
 * A person with exactly one membership is selected into it automatically.
 */
export async function resolveWorkspaceSelection(): Promise<WorkspaceSelection> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { status: "unauthenticated" };
  if (!user.email_confirmed_at) return { status: "email_unverified", user };

  const current = await supabase.rpc("current_workspace").maybeSingle<WorkspaceRow>();
  if (current.error) throw new Error("We couldn't resolve your Quincestone workspace.");
  if (current.data) return selected(user, current.data);

  const { data: memberships, error } = await supabase.from("workspace_members").select("workspace_id").eq("user_id", user.id).limit(2);
  if (error) throw new Error("We couldn't resolve your Quincestone workspace.");
  if (!memberships?.length) return { status: "none", user };
  if (memberships.length > 1) return { status: "choose", user };

  const chosen = await supabase.rpc("select_workspace", { target_workspace: memberships[0].workspace_id }).maybeSingle<WorkspaceRow>();
  if (chosen.error || !chosen.data) return { status: "unavailable", user };
  return selected(user, chosen.data);
}

/** The session's selected workspace, or null when none is authorized. */
export async function getCurrentWorkspace() {
  const selection = await resolveWorkspaceSelection();
  if (selection.status !== "selected") return null;
  return { user: selection.user, role: selection.role, workspace: selection.workspace };
}

/** Binds this session to a workspace the caller is authorized to operate. */
export async function selectWorkspace(workspaceId: string): Promise<SelectedWorkspace | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("select_workspace", { target_workspace: workspaceId }).maybeSingle<WorkspaceRow>();
  if (error || !data) return null;
  return { id: data.workspace_id, name: data.name, slug: data.slug };
}
