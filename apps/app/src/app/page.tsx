import { redirect } from "next/navigation";
import { resolveWorkspaceSelection } from "@/lib/workspace-context";

export default async function HomePage() {
  const selection = await resolveWorkspaceSelection();
  if (selection.status === "unauthenticated") redirect("/sign-in");
  if (selection.status === "none") redirect("/onboarding");
  redirect(selection.status === "selected" ? "/dashboard" : "/account/businesses");
}
