import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { resolveWorkspaceSelection } from "@/lib/workspace-context";

export const dynamic = "force-dynamic";

// Every Business OS page renders inside the workspace bound to this session.
// The database re-checks membership, verified email and MFA on each read.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const selection = await resolveWorkspaceSelection();
  if (selection.status === "unauthenticated") redirect("/sign-in?next=/dashboard");
  if (selection.status === "none") redirect("/onboarding");
  if (selection.status !== "selected") redirect(`/account/businesses?notice=${selection.status}`);
  return <AppShell>{children}</AppShell>;
}
