import { redirect } from "next/navigation";
import { requirePlatformRole } from "@/lib/platform-authority";
import AdminSignInForm from "./form";
import "./sign-in.css";

export const dynamic = "force-dynamic";

export default async function SignInPage() {
  let authorized = false;
  try { await requirePlatformRole("operator"); authorized = true; } catch {}
  if (authorized) redirect("/");
  return <main className="admin-entry">
    <section className="admin-entry-panel" aria-labelledby="entry-title">
      <p className="admin-entry-wordmark">QUINCESTONE</p>
      <div>
        <h1 id="entry-title">Sign in to Admin.</h1>
        <p className="admin-entry-copy">Access is by invitation only. Use your authorized Quincestone account.</p>
      </div>
      <AdminSignInForm />
      <p className="admin-entry-note">Internal platform administration</p>
    </section>
  </main>;
}
