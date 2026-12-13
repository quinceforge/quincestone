"use client";

import Link from "next/link";
import { FormEvent, Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { parseReturnDestination, parseSafeAccountPath, returnDestinationUrl } from "@/lib/return-to";

function SignUpForm() {
  const params = useSearchParams();
  const returnTo = useMemo(() => parseReturnDestination(params.get("return_to")), [params]);
  const nextPath = useMemo(() => parseSafeAccountPath(params.get("continue") ?? params.get("next")), [params]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setBusy(true); setMessage("");
    const data = new FormData(event.currentTarget);
    try {
    const supabase = createClient();
    const origin = window.location.origin;
    const callback = new URL(`${origin}/callback`);
    callback.searchParams.set("return_to", returnTo);
    if (nextPath) callback.searchParams.set("continue", nextPath);
    const { data: signUpData, error } = await supabase.auth.signUp({
      email: String(data.get("email") ?? "").trim(),
      password: String(data.get("password") ?? ""),
      options: { emailRedirectTo: callback.toString(), data: { first_name: String(data.get("first_name") ?? "").trim(), last_name: String(data.get("last_name") ?? "").trim() } },
    });
    if (error) { setMessage(error.message); setBusy(false); return; }
    if (signUpData.session) window.location.assign(returnDestinationUrl(returnTo, nextPath)); else { setMessage("Check your email to verify your account."); setBusy(false); }
    } catch { setMessage("Unable to create your account. Please try again."); setBusy(false); }
  }

  const signInParams = new URLSearchParams({ return_to: returnTo });
  if (nextPath) signInParams.set("continue", nextPath);

  return <main className="auth-page"><section className="auth-card" data-busy={busy}><svg className="auth-emblem" viewBox="0 0 150 150" aria-hidden="true" fill="currentColor"><path d="M49 8H142V101H104V43H90V72L49 36Z"/><path fillRule="evenodd" d="M8 45H32L111 123V142H8ZM47 76V108H65V94Z"/></svg><h1>Create your account</h1><p>One identity for your individual Quincestone relationship.</p><form onSubmit={submit} aria-busy={busy}><fieldset disabled={busy} className="auth-fields"><div className="field-row"><label>First name<input name="first_name" autoComplete="given-name" /></label><label>Last name<input name="last_name" autoComplete="family-name" /></label></div><label>Email<input required name="email" type="email" autoComplete="email" /></label><label>Password<input required name="password" type="password" minLength={8} autoComplete="new-password" /></label></fieldset>{message ? <p className="form-message" role="status">{message}</p> : null}<button className="primary-button" disabled={busy}>{busy && <span className="auth-spinner" aria-hidden="true"/>}{busy ? "Creating…" : "Create account"}</button></form><p className="auth-foot">Already have an account? <Link href={`/sign-in?${signInParams.toString()}`}>Sign in</Link></p></section></main>;
}

export default function SignUpPage() {
  return <Suspense fallback={<main className="auth-page"><section className="auth-card" aria-busy="true"><svg className="auth-emblem" viewBox="0 0 150 150" aria-hidden="true" fill="currentColor"><path d="M49 8H142V101H104V43H90V72L49 36Z"/><path fillRule="evenodd" d="M8 45H32L111 123V142H8ZM47 76V108H65V94Z"/></svg><h1>Create your account</h1><p role="status"><span className="auth-spinner" aria-hidden="true"/> Preparing secure registration…</p></section></main>}><SignUpForm /></Suspense>;
}
