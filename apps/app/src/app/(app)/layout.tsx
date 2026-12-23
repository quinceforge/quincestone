import "../business/[workspace]/business.css";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { BusinessDirectoryUnavailableError, listAccountBusinesses } from "@/lib/account-businesses";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  // Legacy unscoped operating routes must never silently choose a tenant.
  // Preserve the existing single-workspace experience; direct owners of
  // multiple workspaces to the authorized Business directory.
  let businesses;
  try {
    businesses = await listAccountBusinesses();
  } catch (error) {
    if (error instanceof BusinessDirectoryUnavailableError) {
      throw new Error("Business directory unavailable. Retry before selecting a workspace.");
    }
    throw error;
  }
  if (businesses.length === 0) redirect("/onboarding");
  if (businesses.length > 1) redirect("/account/businesses");

  return <AppShell>{children}</AppShell>;
}
