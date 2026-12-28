import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getWorkspaceSelection } from "@/lib/workspace-context";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const selection = await getWorkspaceSelection();
  if (selection.kind === "unauthenticated") redirect("/sign-in");
  if (selection.kind === "none") redirect("/onboarding");
  if (selection.kind === "multiple") redirect("/account/businesses");
  if (selection.kind !== "single") throw new Error("We couldn't resolve your Quincestone workspace.");

  return <AppShell>{children}</AppShell>;
}
