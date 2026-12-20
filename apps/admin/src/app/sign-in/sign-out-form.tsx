"use client";

import { useActionState } from "react";
import { signOutAdmin } from "./actions";

export default function AdminSignOutForm() {
  const [state, action, pending] = useActionState(signOutAdmin, { error: "" });
  return <form action={action}>
    <button type="submit" disabled={pending} className="text-button">{pending ? "Signing out…" : "Sign out"}</button>
    {state.error && <p role="alert">{state.error}</p>}
  </form>;
}
