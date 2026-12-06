import { redirect } from "next/navigation";
import OnboardingForm from "./OnboardingForm";
import { resolveWorkspaceSelection } from "@/lib/workspace-context";

export default async function OnboardingPage() {
  const selection = await resolveWorkspaceSelection();
  if (selection.status === "unauthenticated") redirect("/sign-in?next=/onboarding");
  if (selection.status === "selected") redirect("/dashboard");
  if (selection.status !== "none") redirect(`/account/businesses?notice=${selection.status}`);

  return (
    <main className="auth">
      <section className="auth-card">
        <div className="brand">QUINCESTONE</div>
        <div className="eyebrow" style={{ marginTop: 18 }}>Workspace setup</div>
        <h1 style={{ fontSize: 30 }}>Create your workspace</h1>
        <p className="lede">Your workspace is where Quincestone organizes customer interactions, knowledge, policies, reviews and operational outcomes.</p>
        <OnboardingForm />
      </section>
    </main>
  );
}
