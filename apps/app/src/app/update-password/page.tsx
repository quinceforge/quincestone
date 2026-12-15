import { EntryShell } from "@/components/auth/entry-shell";
import { safeAuthenticatedNext, type EntrySearchParams } from "@/lib/auth-return";
import { UpdatePasswordForm } from "./update-password-form";

export default async function UpdatePasswordPage({ searchParams }: { searchParams: EntrySearchParams }) {
  const { next } = await searchParams;
  return <EntryShell><UpdatePasswordForm next={safeAuthenticatedNext(typeof next === "string" ? next : null)} /></EntryShell>;
}
