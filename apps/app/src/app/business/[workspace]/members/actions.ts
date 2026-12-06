"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { QUINCESTONE_SURFACE_ORIGINS } from "@quincestone/types/auth";
import { createClient } from "@/lib/supabase/server";

export type InviteState = { error?: string; link?: string; email?: string; expiresAt?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLES = new Set(["owner", "admin", "member"]);

function field(form: FormData, name: string) { return String(form.get(name) ?? "").trim(); }

function membersPath(slug: string, query = "") {
  return `/business/${encodeURIComponent(slug)}/members${query}`;
}

// Database errors carry stable SQLSTATEs; only these messages are shown.
function friendly(code: string | undefined, message: string | undefined): string {
  if (code === "23505") return "This person is already a member or already has a pending invitation.";
  if (code === "23514") return "A business must keep at least one owner.";
  if (code === "22023") return message === "invalid invitation email" ? "Enter a valid email address." : "That role or validity is not allowed.";
  if (code === "55000") return "That invitation is no longer pending.";
  if (code === "42501") return message?.includes("verified email") ? "Verify your email address first." : "You do not have authority for that change.";
  return "The change could not be saved.";
}

/** Issues a one-time invitation link. The token is shown once and never stored in plaintext. */
export async function inviteMemberAction(_prev: InviteState, form: FormData): Promise<InviteState> {
  const workspaceId = field(form, "workspace_id");
  const email = field(form, "email").toLowerCase();
  const role = field(form, "role") === "admin" ? "admin" : "member";
  if (!UUID.test(workspaceId)) return { error: "Business not available." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("create_workspace_invitation", { target_workspace: workspaceId, invitee_email: email, invitee_role: role })
    .single<{ invitation_id: string; token: string; expires_at: string }>();
  if (error || !data) return { error: friendly(error?.code, error?.message) };
  revalidatePath("/business/[workspace]/members", "page");
  const link = new URL("/invitations/accept", QUINCESTONE_SURFACE_ORIGINS.app);
  link.searchParams.set("token", data.token);
  return { link: link.toString(), email, expiresAt: data.expires_at };
}

export async function revokeInvitationAction(form: FormData) {
  const id = field(form, "invitation_id");
  const slug = field(form, "slug");
  const supabase = await createClient();
  const { error } = UUID.test(id) ? await supabase.rpc("revoke_workspace_invitation", { invitation_id: id }) : { error: { code: "42501", message: "" } };
  revalidatePath(membersPath(slug));
  redirect(membersPath(slug, error ? `?error=${encodeURIComponent(friendly(error.code, error.message))}` : "?saved=revoked"));
}

export async function setMemberRoleAction(form: FormData) {
  const workspaceId = field(form, "workspace_id");
  const userId = field(form, "user_id");
  const role = field(form, "role");
  const slug = field(form, "slug");
  if (!UUID.test(workspaceId) || !UUID.test(userId) || !ROLES.has(role)) redirect(membersPath(slug, "?error=That%20change%20is%20not%20allowed."));
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_workspace_member_role", { target_workspace: workspaceId, target_user: userId, new_role: role });
  revalidatePath(membersPath(slug));
  redirect(membersPath(slug, error ? `?error=${encodeURIComponent(friendly(error.code, error.message))}` : "?saved=role"));
}

export async function leaveWorkspaceAction(form: FormData) {
  const workspaceId = field(form, "workspace_id");
  const slug = field(form, "slug");
  if (!UUID.test(workspaceId)) redirect("/account/businesses?notice=unavailable");
  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_workspace", { target_workspace: workspaceId });
  if (error) redirect(membersPath(slug, `?error=${encodeURIComponent(friendly(error.code, error.message))}`));
  redirect("/account/businesses?notice=left");
}
