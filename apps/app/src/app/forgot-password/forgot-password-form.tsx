"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { authCallbackUrl, authEntryHref } from "@/lib/auth-return";
import { createClient } from "@/lib/supabase/browser";

export function ForgotPasswordForm({ next, expired }: { next: string; expired: boolean }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(expired ? "This reset link is incomplete or has expired. Request a new one." : "");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setSent(false);
    try {
      const { error: authError } = await createClient().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: authCallbackUrl(window.location.origin, next, "recovery"),
      });
      if (authError) return setError("We couldn’t request a reset link. Try again in a moment.");
      setSent(true);
    } catch {
      setError("We couldn’t reach Quincestone. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <h1 id="identity-heading">Reset your password</h1>
    <p>Enter the email address you use for Quincestone.</p>
    <form className="identity-entry-steps" onSubmit={submit}>
      <label>Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      {error && <p role="alert" className="identity-error">{error}</p>}
      {sent && <p role="status">If an account exists for that email, check your inbox for a reset link.</p>}
      <button className="identity-entry-button" disabled={busy} type="submit">{busy ? "Sending…" : "Send reset link"}</button>
    </form>
    <p className="identity-entry-footer"><Link href={authEntryHref("/sign-in", next)}>Back to sign in</Link></p>
  </>;
}
