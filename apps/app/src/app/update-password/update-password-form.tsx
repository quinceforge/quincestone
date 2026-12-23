"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { updateRecoveryPassword } from "./actions";
import { authEntryHref } from "@/lib/auth-return";

export function UpdatePasswordForm({ next, userId, maskedEmail }: { next: string; userId: string | null; maskedEmail: string | null }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState<"ready" | "expired" | "complete">(userId ? "ready" : "expired");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");


  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || status !== "ready" || !userId) return;
    setError("");
    if (password !== confirmation) return setError("Passwords do not match.");
    setBusy(true);
    try {
      const result = await updateRecoveryPassword(password, confirmation, userId);
      if (result === "invalid_password") return setError("Use matching passwords between 8 and 1,024 characters.");
      if (result === "account_changed") {
        setStatus("expired");
        return;
      }
      if (result === "failed") return setError("We couldn’t update your password. Try again or request a new reset link.");
      setStatus("complete");
      setPassword("");
      setConfirmation("");
      if (result === "complete_signout_failed") setError("Your password was changed, but we couldn’t sign you out automatically.");
    } catch {
      setError("We couldn’t finish the request. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <h1 id="identity-heading">Choose a new password</h1>
    {status === "expired" && <>
      <p role="alert">This reset link is invalid or has expired.</p>
      <Link href={authEntryHref("/forgot-password", next)}>Request a new reset link</Link>
    </>}
    {status === "ready" && (
      <form className="identity-entry-steps" onSubmit={submit}>
        <p>Resetting password for {maskedEmail}.</p>
        <label>New password<input required minLength={8} maxLength={1024} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <label>Confirm password<input required minLength={8} maxLength={1024} type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>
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
