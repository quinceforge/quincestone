"use client";
import { useActionState } from "react";
import { inviteMemberAction, type InviteState } from "./actions";

export function InviteForm({ workspaceId, canInviteAdmin }: { workspaceId: string; canInviteAdmin: boolean }) {
  const [state, action, pending] = useActionState<InviteState, FormData>(inviteMemberAction, {});
  return <form className="account-form" action={action}>
    <h2>Invite a person</h2>
    <input type="hidden" name="workspace_id" value={workspaceId} />
    <label>Email<input required name="email" type="email" autoComplete="off" /></label>
    <label>Role<select name="role" defaultValue="member"><option value="member">Member</option>{canInviteAdmin ? <option value="admin">Admin</option> : null}</select></label>
    {state.error ? <p className="form-error" role="alert">{state.error}</p> : null}
    {state.link ? <div className="form-message" role="status">
      <p>Invitation created for {state.email}. Copy this link now; it is shown only once and expires {state.expiresAt ? new Date(state.expiresAt).toUTCString() : "in 7 days"}.</p>
      <input readOnly value={state.link} aria-label="One-time invitation link" onFocus={event => event.currentTarget.select()} />
      <p className="muted">The invited person must sign in with a verified Quincestone identity using this email address.</p>
    </div> : null}
    <button className="primary-button" disabled={pending}>{pending ? "Creating…" : "Create invitation link"}</button>
  </form>;
}
