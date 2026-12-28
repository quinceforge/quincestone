import { QuincestoneWordmark } from "@quincestone/ui/brand-signature";
import { redirect } from "next/navigation";
import OnboardingForm from "./OnboardingForm";
import { getWorkspaceSelection } from "@/lib/workspace-context";

export default async function OnboardingPage() {
  const selection = await getWorkspaceSelection();
  if (selection.kind === "unauthenticated") redirect("/sign-in");
  if (selection.kind === "multiple") redirect("/account/businesses");
  if (selection.kind === "single") redirect("/dashboard");
  if (selection.kind !== "none") throw new Error("We couldn't resolve your Quincestone workspace.");

  return (
    <main className="auth">
      <section className="auth-card">
        <div className="brand"><QuincestoneWordmark width={148} height={16} style={{ display: "block", maxWidth: "100%" }} /></div>
        <div className="eyebrow" style={{ marginTop: 18 }}>Workspace setup</div>
        <h1 style={{ fontSize: 30 }}>Create your workspace</h1>
        <p className="lede">Your workspace is where Quincestone organizes customer interactions, knowledge, policies, reviews and operational outcomes.</p>
        <OnboardingForm />
      </section>
    </main>
  );
}
