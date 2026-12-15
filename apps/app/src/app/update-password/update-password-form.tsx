"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/browser";
import { authEntryHref } from "@/lib/auth-return";

export function UpdatePasswordForm({ next }: { next: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState<"checking" | "ready" | "expired" | "complete">("checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void createClient().auth.getUser().then(({ data }) => setStatus(data.user ? "ready" : "expired"));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || status !== "ready") return;
    setError("");
    if (password !== confirmation) return setError("Passwords do not match.");
    setBusy(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) return setError("We couldn’t update your password. Try again or request a new reset link.");
      setStatus("complete");
      setPassword("");
      setConfirmation("");
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) setError("Your password was changed, but we couldn’t sign you out automatically.");
    } catch {
      setError("We couldn’t finish the request. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <h1 id="identity-heading">Choose a new password</h1>
    {status === "checking" && <p role="status">Checking your reset link…</p>}
    {status === "expired" && <>
      <p role="alert">This reset link is invalid or has expired.</p>
      <Link href={authEntryHref("/forgot-password", next)}>Request a new reset link</Link>
    </>}
    {status === "ready" && (
      <form className="identity-entry-steps" onSubmit={submit}>
        <label>New password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <label>Confirm password<input required minLength={8} type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>
        {error && <p role="alert" className="identity-error">{error}</p>}
        <button className="identity-entry-button" disabled={busy} type="submit">{busy ? "Updating…" : "Update password"}</button>
      </form>
    )}
    {status === "complete" && <>
      <p role="status">Your password has been updated.</p>
      {error && <p role="alert" className="identity-error">{error}</p>}
      <Link href={authEntryHref("/sign-in", next)}>Return to sign in</Link>
    </>}
  </>;
}
