"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

export default function ResetPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(""); setMessage("");
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");
    const confirm = String(data.get("confirm_password") ?? "");
    if (password !== confirm) { setError("Passwords do not match."); setBusy(false); return; }
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) setError("We couldn't update your password. Please request a new recovery link and try again.");
    else setMessage("Password updated. You can continue to your Account.");
    setBusy(false);
  }

  return <main className="auth-page"><section className="auth-card" data-busy={busy}><svg className="auth-emblem" viewBox="0 0 150 150" aria-hidden="true" fill="currentColor"><path d="M49 8H142V101H104V43H90V72L49 36Z"/><path fillRule="evenodd" d="M8 45H32L111 123V142H8ZM47 76V108H65V94Z"/></svg><h1>Choose a new password</h1><p>Set a new password for your Quincestone identity.</p><form onSubmit={submit} aria-busy={busy}><label>New password<input required name="password" type="password" minLength={8} autoComplete="new-password" /></label><label>Confirm password<input required name="confirm_password" type="password" minLength={8} autoComplete="new-password" /></label>{error ? <p className="form-error" role="alert">{error}</p> : null}{message ? <p className="form-message" role="status">{message}</p> : null}<button className="primary-button" disabled={busy}>{busy && <span className="auth-spinner" aria-hidden="true"/>}{busy ? "Updating…" : "Update password"}</button></form><p className="auth-foot"><Link href="/">Continue to Account</Link></p></section></main>;
}
