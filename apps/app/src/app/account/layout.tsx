import { redirect } from "next/navigation";
import { AccountShell } from "@/components/account/account-shell";
import { createClient } from "@/lib/supabase/server";
import { listAccountBusinesses } from "@/lib/account-businesses";
import "./account.css";

export const dynamic = "force-dynamic";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/account");
  const businesses = await listAccountBusinesses().catch(() => null);
  const businessHref = businesses?.length === 1 ? `/business/${encodeURIComponent(businesses[0].workspace.slug)}` : "/account/businesses";
  return <AccountShell email={user.email} businessHref={businessHref} businessCount={businesses?.length ?? 0}>{children}</AccountShell>;
}