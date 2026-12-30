"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { authEntryHref, navigateAuthenticatedNext } from "@/lib/auth-return";
import { createClient } from "@/lib/supabase/browser";

export function SignInForm({ next, callbackError }: { next: string; callbackError: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(callbackError ? "This email link is incomplete or has expired. Request a new link or sign in." : "");

  useEffect(() => {
    void createClient().auth.getUser().then(({ data }) => {
      if (data.user) navigateAuthenticatedNext(next);
    });
  }, [next]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: authError } = await createClient().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (!authError) return navigateAuthenticatedNext(next);
      const message = authError.message.toLowerCase();
      if (message.includes("email not confirmed")) setError("Confirm your email address before signing in.");
      else if (message.includes("invalid login credentials")) setError("The email or password is incorrect.");
      else setError("We couldn’t sign you in. Try again in a moment.");
    } catch {
      setError("We couldn’t reach Quincestone. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <h1 id="identity-heading">Sign in to Quincestone</h1>
    <form className="identity-entry-steps" onSubmit={submit}>
      <label>Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label>Password<input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      {error && <p role="alert" className="identity-error">{error}</p>}
      <button type="submit" className="identity-entry-button" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      <Link href={authEntryHref("/forgot-password", next)}>Forgot password?</Link>
    </form>
    <p className="identity-entry-footer">New to Quincestone? <Link href={authEntryHref("/sign-up", next)}>Create account</Link></p>
  </>;
}
