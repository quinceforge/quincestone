import { EntryShell } from "@/components/auth/entry-shell";
import { safeAuthenticatedNext, type EntrySearchParams } from "@/lib/auth-return";
import { SignUpForm } from "./sign-up-form";

export default async function SignUpPage({ searchParams }: { searchParams: EntrySearchParams }) {
  const { next } = await searchParams;
  return <EntryShell signup><SignUpForm next={safeAuthenticatedNext(typeof next === "string" ? next : null)} /></EntryShell>;
}
