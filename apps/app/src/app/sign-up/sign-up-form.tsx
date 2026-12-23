"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { authCallbackUrl, authEntryHref, navigateAuthenticatedNext } from "@/lib/auth-return";
import { createClient } from "@/lib/supabase/browser";

function signupError(message: string) {
  const detail = message.toLowerCase();
  if (detail.includes("password") && detail.includes("weak")) return "Choose a stronger password and try again.";
  if (detail.includes("invalid") && detail.includes("email")) return "Enter a valid email address.";
  if (detail.includes("rate limit") || detail.includes("too many")) return "Wait a moment before trying again.";
  return "We couldn’t complete your request. Try again in a moment.";
}

export function SignUpForm({ next }: { next: string }) {
  const [step, setStep] = useState<"name" | "credentials" | "confirmation">("name");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);

  useEffect(() => {
    if (previousStep.current !== step) heading.current?.focus();
    previousStep.current = step;
  }, [step]);

  useEffect(() => {
    const supabase = createClient();
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigateAuthenticatedNext(next);
    });
  }, [next]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (busy) return;
    if (step === "name") {
      if (!firstName.trim() || !lastName.trim()) return setError("Enter your first and last names.");
      setStep("credentials");
      return;
    }
    if (password !== confirmation) return setError("Passwords do not match.");
    setBusy(true);
    try {
      const { data, error: authError } = await createClient().auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: { first_name: firstName.trim(), last_name: lastName.trim() },
          emailRedirectTo: authCallbackUrl(window.location.origin, next, "signup"),
        },
      });
      if (authError) return setError(signupError(authError.message));
      if (data.session) return navigateAuthenticatedNext(next);
      setPassword("");
      setConfirmation("");
      setStep("confirmation");
    } catch {
      setError("We couldn’t reach Quincestone. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { error: authError } = await createClient().auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: authCallbackUrl(window.location.origin, next, "signup") },
      });
      if (authError) return setError(signupError(authError.message));
      setNotice("If confirmation is still needed, check your inbox for a new link.");
    } catch {
      setError("We couldn’t reach Quincestone. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    {step !== "confirmation" && (
      <ol className="identity-signup-progress" role="list" aria-label="Signup progress">
        <li aria-current={step === "name" ? "step" : undefined} data-complete={step === "credentials" || undefined}>Your name</li>
        <li aria-current={step === "credentials" ? "step" : undefined}>Sign-in details</li>
      </ol>
    )}
    <h1 ref={heading} id="identity-heading" tabIndex={-1}>
      {step === "confirmation" ? "Check your email" : step === "name" ? "What should we call you?" : "Set up your sign-in"}
    </h1>
    {step === "name" && <p className="identity-signup-intro">One Quincestone account for your orders, saved items, and any businesses you’re part of.</p>}
    {step === "credentials" && <p className="identity-signup-intro">Nice to meet you, {firstName.trim()}. Use an email you can access to confirm your account.</p>}
    {step === "confirmation" ? (
      <div className="identity-entry-steps">
        <p>If your account needs confirmation, open the link sent to <strong>{email.trim().toLowerCase()}</strong>.</p>
        <button type="button" className="identity-entry-text-button" disabled={busy} onClick={resend}>{busy ? "Requesting…" : "Resend confirmation email"}</button>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert" className="identity-error">{error}</p>}
      </div>
    ) : (
      <form key={step} className="identity-entry-steps" onSubmit={submit}>
        {step === "name" ? <>
          <div className="identity-signup-names">
            <label>First name<input required autoComplete="given-name" maxLength={80} value={firstName} onChange={(event) => setFirstName(event.target.value)} /></label>
            <label>Last name<input required autoComplete="family-name" maxLength={80} value={lastName} onChange={(event) => setLastName(event.target.value)} /></label>
          </div>
        </> : <>
          <label>Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>
            Password
            <input required type="password" minLength={8} autoComplete="new-password" aria-describedby="signup-password-hint" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          <p className="identity-signup-hint" id="signup-password-hint">Use at least 8 characters.</p>
          <label>Confirm password<input required type="password" minLength={8} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>
        </>}
        {error && <p role="alert" className="identity-error">{error}</p>}
        <button className="identity-entry-button" disabled={busy} type="submit">{step === "name" ? "Continue" : busy ? "Creating account…" : "Create account"}</button>
        {step === "credentials" && <button className="identity-entry-text-button" disabled={busy} type="button" onClick={() => { setError(""); setStep("name"); }}>Back</button>}
      </form>
    )}
    <p className="identity-entry-footer">Already have an account? <Link href={authEntryHref("/sign-in", next)}>Sign in</Link></p>
  </>;
}
