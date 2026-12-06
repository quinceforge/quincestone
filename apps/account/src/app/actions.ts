"use server";

import { redirect } from "next/navigation";
import { isRecoverySession, toQuincestoneSession } from "@quincestone/types/auth";
import { createClient } from "@/lib/supabase/server";
import { requestOrigin } from "@/lib/request-origin";
import { accountRedirectTarget, authReturnQuery, readAuthReturn } from "@/lib/return-to";

// Every Account authentication step runs on the server: session cookies are
// httpOnly, so the browser never holds or writes Supabase tokens.

export type AuthFormState = { error?: string; message?: string; confirmationPending?: boolean };

const MIN_PASSWORD_LENGTH = 8;

function field(form: FormData, name: string, max = 320): string {
  const value = form.get(name);
  return typeof value === "string" ? value.slice(0, max) : "";
}

function formReturn(form: FormData) {
  return readAuthReturn(new URLSearchParams({ return_to: field(form, "return_to", 64), next: field(form, "next", 2048) }));
}

async function callbackUrl(intent: ReturnType<typeof readAuthReturn>) {
  return `${await requestOrigin()}/callback${authReturnQuery(intent)}`;
}

function friendlyAuthError(error: { code?: string; message: string; status?: number }): string {
  const code = error.code ?? "";
  const message = error.message.toLowerCase();
  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit" || error.status === 429 || message.includes("rate limit")) {
    return "Too many attempts. Please wait before trying again.";
  }
  if (code === "email_not_confirmed" || message.includes("not confirmed")) {
    return "Confirm your email address first. Use the link we sent, or create the account again to resend it.";
  }
  if (code === "invalid_credentials" || message.includes("invalid login")) return "The email or password is incorrect.";
  if (code === "weak_password" || message.includes("password")) return `Choose a stronger password of at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (message.includes("email")) return "Check your email address and try again.";
  return "We couldn't complete this request. Please try again.";
}

export async function signInAction(_state: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = field(form, "email").trim().toLowerCase();
  const password = field(form, "password", 256);
  if (!email || !password) return { error: "Enter your email and password." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: friendlyAuthError(error) };
  redirect(accountRedirectTarget(formReturn(form)));
}

export async function signUpAction(_state: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = field(form, "email").trim().toLowerCase();
  const password = field(form, "password", 256);
  if (!email) return { error: "Enter your email address." };
  if (password !== field(form, "confirm_password", 256)) return { error: "Passwords do not match." };
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.` };
  const intent = formReturn(form);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: await callbackUrl(intent),
      data: { first_name: field(form, "first_name", 100).trim(), last_name: field(form, "last_name", 100).trim() },
    },
  });
  if (error) return { error: friendlyAuthError(error) };
  if (data.session) redirect(accountRedirectTarget(intent));
  return { confirmationPending: true, message: "Account created. Check your inbox for a verification link; your email must be verified before you can use a business workspace." };
}

export async function resendConfirmationAction(_state: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = field(form, "email").trim().toLowerCase();
  if (!email) return { confirmationPending: true, error: "Enter your email address to resend confirmation." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: await callbackUrl(formReturn(form)) } });
  if (error && (error.status === 429 || error.code?.startsWith("over_"))) return { confirmationPending: true, error: friendlyAuthError(error) };
  return { confirmationPending: true, message: "If confirmation is pending for this address, a new email has been requested. Check your inbox and spam folder." };
}

export async function forgotPasswordAction(_state: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = field(form, "email").trim().toLowerCase();
  if (!email) return { error: "Enter your account email." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: await callbackUrl({ returnTo: null, next: "/reset-password" }),
  });
  if (error && (error.status === 429 || error.code?.startsWith("over_"))) return { error: friendlyAuthError(error) };
  // Same answer whether or not the address exists.
  return { message: "If an account exists for that email, a secure password reset link has been sent." };
}

export async function resetPasswordAction(_state: AuthFormState, form: FormData): Promise<AuthFormState> {
  const supabase = await createClient();
  const [{ data: userData }, { data: claimsData }] = await Promise.all([supabase.auth.getUser(), supabase.auth.getClaims()]);
  if (!userData.user || !isRecoverySession(toQuincestoneSession(userData.user, claimsData?.claims))) {
    return { error: "This recovery link has expired or was already used. Request a new one." };
  }
  const password = field(form, "password", 256);
  if (password !== field(form, "confirm_password", 256)) return { error: "Passwords do not match." };
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.` };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: friendlyAuthError(error) };
  // A recovered password ends every other session of this identity.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/security?password=updated");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in");
}

/** Revokes every session of this identity on every surface and device. */
export async function signOutEverywhere() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (error) redirect("/security?revocation=failed");
  redirect("/sign-in?signed_out=everywhere");
}
