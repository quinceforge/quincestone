"use client";

import { useActionState } from "react";
import { signInAdmin } from "./actions";

export default function AdminSignInForm() {
  const [state, action, pending] = useActionState(signInAdmin, { error: "" });
  return <form action={action} className="admin-entry-form">
    <label htmlFor="admin-email">Email address</label>
    <input id="admin-email" name="email" type="email" autoComplete="username" required maxLength={254} disabled={pending} />
    <label htmlFor="admin-password">Password</label>
    <input id="admin-password" name="password" type="password" autoComplete="current-password" required maxLength={1024} disabled={pending} />
    {state.error && <p role="alert" className="admin-entry-error">{state.error}</p>}
    <button type="submit" disabled={pending} className="admin-entry-button">{pending ? "Signing in…" : "Sign in"}</button>
  </form>;
}
