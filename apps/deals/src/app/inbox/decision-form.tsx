"use client";
import { useActionState } from "react";
import { decide } from "./actions";

export function DecisionForm({id}:{id:string}) {
  const [message, action, pending] = useActionState(decide.bind(null,id),"");
  return <details><summary>Record a decision</summary>
    <form action={action} className="deal-form">
      <p>Review the deal first. This decision is final and does not authorize payment.</p>
      <label>Reason<textarea name="reason" required maxLength={1000}/></label>
      <label>Decision<select name="outcome" required defaultValue="">
        <option value="" disabled>Choose a decision</option>
        <option value="approved">Approve</option><option value="declined">Decline</option>
      </select></label>
      <button className="button button-primary" disabled={pending}>{pending ? "Saving…" : "Confirm decision"}</button>
      <p role="status">{message}</p>
    </form>
  </details>;
}
