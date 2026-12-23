import { EntryShell } from "@/components/auth/entry-shell";
import { safeAuthenticatedNext, type EntrySearchParams } from "@/lib/auth-return";
import { ForgotPasswordForm } from "./forgot-password-form";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: EntrySearchParams }) {
  const { next, error } = await searchParams;
  return <EntryShell><ForgotPasswordForm next={safeAuthenticatedNext(typeof next === "string" ? next : null)} expired={error === "expired"} /></EntryShell>;
}
