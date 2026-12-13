"use client";

import Link from "next/link";
import { FormEvent, Suspense, useMemo, useState, useRef, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { parseReturnDestination, parseSafeAccountPath, returnDestinationUrl } from "@/lib/return-to";

function SignUpForm() {
  const params = useSearchParams();
  const returnTo = useMemo(() => parseReturnDestination(params.get("return_to")), [params]);
  const nextPath = useMemo(() => parseSafeAccountPath(params.get("continue") ?? params.get("next")), [params]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const [step, setStep] = useState(0);
  const [values, setValues] = useState({ first_name: "", last_name: "", email: "", password: "", region: "", purpose: "" });
  const [verifiedPending, setVerifiedPending] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (step > 0 || verifiedPending) heading.current?.focus(); }, [step, verifiedPending]);
  function field(key: keyof typeof values) { return { value: values[key], onChange: (event: React.ChangeEvent<HTMLInputElement>) => setValues(previous => ({ ...previous, [key]: event.target.value })) }; }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || verifiedPending) return; setMessage("");
    if (step === 0 && (!values.first_name.trim() || !values.last_name.trim())) { setMessage("Enter your first and last name."); return; }
    if (step < 4) { setStep(step + 1); return; }
    setBusy(true);
    try {
    const supabase = createClient();
    const origin = window.location.origin;
    const callback = new URL(`${origin}/callback`);
    callback.searchParams.set("return_to", returnTo);
    if (nextPath) callback.searchParams.set("continue", nextPath);
    const { data: signUpData, error } = await supabase.auth.signUp({
      email: values.email.trim(),
      password: values.password,
      options: { emailRedirectTo: callback.toString(), data: { first_name: values.first_name.trim(), last_name: values.last_name.trim(), account_preferences: { region: values.region.trim().toUpperCase(), purpose: values.purpose } } },
    });
    if (error) { setMessage(error.message); setBusy(false); return; }
    if (signUpData.session) window.location.assign(returnDestinationUrl(returnTo, nextPath)); else { setVerifiedPending(true); setValues(previous => ({ ...previous, password: "" })); setBusy(false); }
    } catch { setMessage("Unable to create your account. Please try again."); setBusy(false); }
  }

  const signInParams = new URLSearchParams({ return_to: returnTo });
  if (nextPath) signInParams.set("continue", nextPath);

  return <main className="auth-page"><section className="auth-card" data-busy={busy}><svg className="auth-emblem" viewBox="0 0 150 150" aria-hidden="true" fill="currentColor"><path d="M49 8H142V101H104V43H90V72L49 36Z"/><path fillRule="evenodd" d="M8 45H32L111 123V142H8ZM47 76V108H65V94Z"/></svg><h1 ref={heading} tabIndex={-1}>{verifiedPending ? "Check your email" : ["Create your account", "Secure your account", "Where are you based?", "Make it yours", "Review your information"][step]}</h1>{verifiedPending ? <p role="status">Follow the verification link sent to your email to continue.</p> : <><p>{["Start with your name.", "Use your email and a strong password to sign in.", "Optional: tell us your country or region.", "Optional: tell us how you intend to use Quincestone.", "Confirm your details before creating your Quincestone account."][step]}</p><form onSubmit={submit} aria-busy={busy}><fieldset disabled={busy} className="auth-fields">{step === 0 ? <><label>First name<input required name="first_name" autoComplete="given-name" {...field("first_name")} /></label><label>Last name<input required name="last_name" autoComplete="family-name" {...field("last_name")} /></label></> : step === 1 ? <><label>Email address<input required name="email" type="email" autoComplete="email" {...field("email")} /></label><label>Password<input required name="password" type="password" minLength={8} autoComplete="new-password" {...field("password")} /></label><small>Use at least 8 characters.</small></> : step === 2 ? <label>Country or region (two-letter country code)<input name="region" autoComplete="country" pattern="[A-Za-z]{2}" maxLength={2} placeholder="US" {...field("region")} /></label> : step === 3 ? <label>Account purpose<select value={values.purpose} onChange={event => setValues(previous => ({ ...previous, purpose: event.target.value }))}><option value="">Prefer not to say</option><option value="personal">Personal shopping</option><option value="business_interest">Explore business services</option><option value="explore">Explore Quincestone</option></select></label> : <dl className="auth-review"><dt>Name</dt><dd>{values.first_name} {values.last_name}</dd><dt>Email address</dt><dd>{values.email}</dd><dt>Country or region</dt><dd>{values.region.toUpperCase() || "Not specified"}</dd><dt>Account purpose</dt><dd>{({personal:"Personal shopping",business_interest:"Explore business services",explore:"Explore Quincestone"} as Record<string,string>)[values.purpose] || "Not specified"}</dd></dl>}</fieldset>{message && <p className="form-message" role="alert">{message}</p>}<button className="primary-button" disabled={busy}>{busy && <span className="auth-spinner" aria-hidden="true"/>}{busy ? "Creating…" : step === 4 ? "Create account" : "Continue"}</button>{step > 0 && <button type="button" className="text-button" disabled={busy} onClick={() => { setMessage(""); setStep(step - 1); }}>Back</button>}</form></>}<p className="auth-foot">Already have an account? <Link href={`/sign-in?${signInParams.toString()}`}>Sign in</Link></p></section></main>;
}

export default function SignUpPage() {
  return <Suspense fallback={<main className="auth-page"><section className="auth-card" aria-busy="true"><svg className="auth-emblem" viewBox="0 0 150 150" aria-hidden="true" fill="currentColor"><path d="M49 8H142V101H104V43H90V72L49 36Z"/><path fillRule="evenodd" d="M8 45H32L111 123V142H8ZM47 76V108H65V94Z"/></svg><h1>Create your account</h1><p role="status"><span className="auth-spinner" aria-hidden="true"/> Preparing secure registration…</p></section></main>}><SignUpForm /></Suspense>;
}
