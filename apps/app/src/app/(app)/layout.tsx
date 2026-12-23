import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { listAccountBusinesses } from "@/lib/account-businesses";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  // Unscoped legacy operating routes cannot infer a tenant from the first
  // membership. Route multi-workspace users to explicit authorized selection.
  const businesses = await listAccountBusinesses();
  if (businesses.length === 0) redirect("/onboarding");
  if (businesses.length > 1) redirect("/account/businesses");

  return <AppShell>{children}</AppShell>;
}
