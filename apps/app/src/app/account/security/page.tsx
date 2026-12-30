import Link from "next/link";
import { redirect } from "next/navigation";
import { SectionPage } from "@/components/account/section-page";
import { createClient } from "@/lib/supabase/server";
import { authEntryHref } from "@/lib/auth-return";

const path = "/account/security";

async function signOutOtherSessions(form: FormData) {
  "use server";

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(authEntryHref("/sign-in", path));
  if (form.get("confirm") !== "on") redirect(path + "?sessions=confirmation-required");

  const { error } = await supabase.auth.signOut({ scope: "others" });
  redirect(path + (error ? "?sessions=unavailable" : "?sessions=revoked"));
}

export default async function SecurityPage({ searchParams }: { searchParams: Promise<{ sessions?: string }> }) {
  const supabase = await createClient();
  const [{ data: { user } }, query] = await Promise.all([supabase.auth.getUser(), searchParams]);
  if (!user) redirect(authEntryHref("/sign-in", path));

  return (
    <SectionPage eyebrow="Account" title="Security" intro="Manage your sign-in and protect your account.">
      <section className="panel settings-list">
        <div>
          <div><h2>Email address</h2><p className="muted">{user.email ?? "No email address is associated with this account."}</p></div>
          {user.email && <span>{user.email_confirmed_at ? "Verified" : "Verification pending"}</span>}
        </div>
        <div>
          <div><h2>Password</h2><p className="muted">Change your password or request a reset link.</p></div>
          <div className="link-stack">
            <Link href={authEntryHref("/update-password", path)}>Change password</Link>
            <Link href={authEntryHref("/forgot-password", path)}>Get a reset link</Link>
          </div>
        </div>
      </section>
      <form action={signOutOtherSessions} className="panel account-form">
        <h2>Sign out other sessions</h2>
        <p className="muted">End your other sessions while staying signed in here.</p>
        {query.sessions === "revoked" && <p role="status">Other sessions were signed out. Previously issued access tokens expire on their own.</p>}
        {query.sessions === "unavailable" && <p role="alert">Other sessions could not be signed out. Try again.</p>}
        {query.sessions === "confirmation-required" && <p role="alert">Confirm before signing out other sessions.</p>}
        <label className="check-row"><input type="checkbox" name="confirm" required /> Sign out my other sessions</label>
        <button type="submit" className="primary-button">Sign out other sessions</button>
      </form>
    </SectionPage>
  );
}
