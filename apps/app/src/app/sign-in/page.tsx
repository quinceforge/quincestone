import { EntryShell } from "@/components/auth/entry-shell";
import { safeAuthenticatedNext, type EntrySearchParams } from "@/lib/auth-return";
import { SignInForm } from "./sign-in-form";

export default async function SignInPage({ searchParams }: { searchParams: EntrySearchParams }) {
  const { next, error } = await searchParams;
  const callbackError = error === "missing_callback_code" || error === "callback_failed";
  return <EntryShell><SignInForm next={safeAuthenticatedNext(typeof next === "string" ? next : null)} callbackError={callbackError} /></EntryShell>;
}
