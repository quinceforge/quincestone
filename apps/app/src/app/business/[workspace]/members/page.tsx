import { notFound } from "next/navigation";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";
import { leaveWorkspaceAction, revokeInvitationAction, setMemberRoleAction } from "./actions";
import { InviteForm } from "./invite-form";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ workspace: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
type Member = { user_id: string; role: string; created_at: string };
type Invitation = { id: string; email: string; role: string; expires_at: string };

export default async function MembersPage({ params, searchParams }: Props) {
  const { workspace: slug } = await params;
  const query = await searchParams;
  const authority = await getAuthorizedBusinessBySlug(slug);
  if (!authority) notFound();
  const { workspace, role, user } = authority;
  const isAdmin = role === "owner" || role === "admin";
  const supabase = await createClient();
  const [{ data: members }, { data: invitations }] = await Promise.all([
    supabase.from("workspace_members").select("user_id, role, created_at").eq("workspace_id", workspace.id).order("created_at", { ascending: true }),
    isAdmin
      ? supabase.from("workspace_invitations").select("id, email, role, expires_at").eq("workspace_id", workspace.id).is("accepted_at", null).is("revoked_at", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as Invitation[] }),
  ]);
  const error = typeof query.error === "string" ? query.error : null;
  return <section className="page-section">
    <span className="eyebrow">Business · Members</span><h1>{workspace.name}</h1>
    <p className="lede">People authorized to operate this business. Owners manage roles; owners and admins invite.</p>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {typeof query.saved === "string" ? <p className="form-message" role="status">Saved.</p> : null}
    <div className="record-list">{((members ?? []) as Member[]).map(member => <article className="record" key={member.user_id}>
      <div><div className="panel-kicker">{member.user_id === user.id ? "You" : `Member ${member.user_id.slice(0, 8)}`}</div><h2>{member.role}</h2></div>
      {role === "owner" && member.user_id !== user.id ? <form action={setMemberRoleAction}>
        <input type="hidden" name="workspace_id" value={workspace.id} /><input type="hidden" name="user_id" value={member.user_id} /><input type="hidden" name="slug" value={workspace.slug} />
        <select name="role" defaultValue={member.role} aria-label="Role"><option value="owner">Owner</option><option value="admin">Admin</option><option value="member">Member</option></select>
        <button className="text-button" type="submit">Change role</button>
      </form> : null}
    </article>)}</div>
    {isAdmin ? <>
      <InviteForm workspaceId={workspace.id} canInviteAdmin={role === "owner"} />
      <h2>Pending invitations</h2>
      {invitations?.length ? <div className="record-list">{(invitations as Invitation[]).map(invitation => <article className="record" key={invitation.id}>
        <div><div className="panel-kicker">{invitation.role} · expires {new Date(invitation.expires_at).toUTCString()}</div><h2>{invitation.email}</h2></div>
        <form action={revokeInvitationAction}><input type="hidden" name="invitation_id" value={invitation.id} /><input type="hidden" name="slug" value={workspace.slug} /><button className="text-button" type="submit">Revoke</button></form>
      </article>)}</div> : <p className="muted">No pending invitations.</p>}
    </> : null}
    <form action={leaveWorkspaceAction}><input type="hidden" name="workspace_id" value={workspace.id} /><input type="hidden" name="slug" value={workspace.slug} /><button className="text-button" type="submit">Leave this business</button></form>
  </section>;
}
