"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  forgotPasswordAction,
  resendConfirmationAction,
  resetPasswordAction,
  signInAction,
  signUpAction,
  type AuthFormState,
} from "@/app/actions";

type Intent = { returnTo: string | null; next: string | null; query: string };

function IntentFields({ intent }: { intent: Intent }) {
  return <>
    {intent.returnTo ? <input type="hidden" name="return_to" value={intent.returnTo} /> : null}
    {intent.next ? <input type="hidden" name="next" value={intent.next} /> : null}
  </>;
}

function Feedback({ state }: { state: AuthFormState }) {
  return <>
    {state.error ? <p className="form-error" role="alert">{state.error}</p> : null}
    {state.message ? <p className="form-message" role="status">{state.message}</p> : null}
  </>;
}

export function SignInForm({ intent, initialError }: { intent: Intent; initialError: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signInAction, initialError ? { error: initialError } : {});
  return <>
    <form action={action}>
      <IntentFields intent={intent} />
      <label>Email<input required name="email" type="email" autoComplete="email" /></label>
      <label>Password<input required name="password" type="password" autoComplete="current-password" /></label>
      <Feedback state={state} />
      <button className="primary-button" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
    <p className="auth-foot"><Link href="/forgot-password">Forgot password?</Link></p>
    <p className="auth-foot">New to Quincestone? <Link href={`/sign-up${intent.query}`}>Create an account</Link></p>
  </>;
}

export function SignUpForm({ intent }: { intent: Intent }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signUpAction, {});
  const [resendState, resendAction, resendPending] = useActionState<AuthFormState, FormData>(resendConfirmationAction, {});
  const current = resendState.message || resendState.error ? resendState : state;
  return <>
    <form action={action}>
      <IntentFields intent={intent} />
      <div className="field-row"><label>First name<input name="first_name" autoComplete="given-name" /></label><label>Last name<input name="last_name" autoComplete="family-name" /></label></div>
      <label>Email<input required name="email" type="email" autoComplete="email" /></label>
      <label>Password<input required name="password" type="password" minLength={8} autoComplete="new-password" /></label>
      <label>Confirm password<input required name="confirm_password" type="password" minLength={8} autoComplete="new-password" /></label>
      <Feedback state={current} />
      <button className="primary-button" disabled={pending}>{pending ? "Creating…" : "Create account"}</button>
      {state.confirmationPending ? <button className="primary-button" type="submit" formAction={resendAction} formNoValidate disabled={resendPending}>{resendPending ? "Requesting…" : "Resend confirmation email"}</button> : null}
    </form>
    <p className="auth-foot">Already have an account? <Link href={`/sign-in${intent.query}`}>Sign in</Link></p>
  </>;
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(forgotPasswordAction, {});
  return <form action={action}>
    <label>Email<input required name="email" type="email" autoComplete="email" /></label>
    <Feedback state={state} />
    <button className="primary-button" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</button>
  </form>;
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(resetPasswordAction, {});
  return <form action={action}>
    <label>New password<input required name="password" type="password" minLength={8} autoComplete="new-password" /></label>
    <label>Confirm password<input required name="confirm_password" type="password" minLength={8} autoComplete="new-password" /></label>
    <Feedback state={state} />
    <button className="primary-button" disabled={pending}>{pending ? "Updating…" : "Update password"}</button>
  </form>;
}
