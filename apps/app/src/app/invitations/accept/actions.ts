"use server";
import { redirect } from "next/navigation";
import { selectWorkspace } from "@/lib/workspace-context";
import { createClient } from "@/lib/supabase/server";

const MESSAGES: Record<string, string> = {
  P0002: "This invitation link is not valid.",
  "55000": "This invitation was already used, revoked or has expired.",
  "42501": "This invitation is for a different verified email address.",
  "28000": "Sign in to accept this invitation.",
};

/** Accepts an invitation for the signed-in, verified identity and opens the business. */
export async function acceptInvitationAction(form: FormData) {
  const token = String(form.get("token") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_workspace_invitation", { invitation_token: token }).single<{ workspace_id: string; role: string }>();
  if (error || !data) {
    const message = (error?.code && MESSAGES[error.code]) || "The invitation could not be accepted.";
    redirect(`/invitations/accept?error=${encodeURIComponent(message)}`);
  }
  const workspace = await selectWorkspace(data.workspace_id);
  redirect(workspace ? `/business/${encodeURIComponent(workspace.slug)}` : "/account/businesses?notice=unavailable");
}
