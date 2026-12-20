"use client";

import { useActionState } from "react";
import { issueDiscoveryInvite, type InvitationState } from "./actions";

export function DiscoveryInviteForm() {
  const [state, action, pending] = useActionState<InvitationState, FormData>(issueDiscoveryInvite, {});
  return <div>
    <p className="lede">Issue a seven-day, single-use invitation for a consenting merchant. It permits an unapproved review request only, not a charge or approval.</p>
    <form action={action}>
      <fieldset disabled={pending}>
        <label>Merchant work email<input name="merchant_email" type="email" maxLength={254} required autoComplete="off" /></label>
        <label><input name="merchant_consent" type="checkbox" required /> I confirm the merchant agreed to receive this invitation.</label>
        <label><input name="replace_existing" type="checkbox" /> Replace an existing unused invitation (invalidates the previous code)</label>
        <button className="button" type="submit">{pending ? "Issuing…" : "Issue invitation"}</button>
      </fieldset>
    </form>
    {state.message && <p role="alert">{state.message}</p>}
    {state.token && !pending && <div role="status"><p>Invitation issued. Copy this code now and share it privately with the intended merchant only. It cannot be retrieved later.</p><label>Private invitation code<input readOnly value={state.token} autoComplete="off" spellCheck={false} /></label></div>}
  </div>;
}
