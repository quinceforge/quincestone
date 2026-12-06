"use client";
import { useActionState } from "react";
import { signInAction, type SignInState } from "./actions";

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(signInAction, {});
  return <form className="auth-form" action={action}>
    <input type="hidden" name="next" value={next} />
    <label>Email<input required name="email" type="email" autoComplete="email" /></label>
    <label>Password<input required name="password" type="password" autoComplete="current-password" /></label>
    {state.error ? <p className="form-error" role="alert">{state.error}</p> : null}
    <button className="button button-primary" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
  </form>;
}
