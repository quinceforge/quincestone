import Link from "next/link";
import { toQuincestoneSession } from "@quincestone/types/auth";
import { SectionPage } from "@/components/section-page";
import { signOutEverywhere } from "@/app/actions";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SecurityPage({ searchParams }: Props) {
  const params = await searchParams;
  const supabase = await createClient();
  const [{ data: userData }, { data: claimsData }] = await Promise.all([supabase.auth.getUser(), supabase.auth.getClaims()]);
  const session = userData.user ? toQuincestoneSession(userData.user, claimsData?.claims) : null;
  return <SectionPage eyebrow="ACCOUNT" title="Security" intro="Manage access to your Quincestone identity.">
    {params.password === "updated" ? <p className="form-message" role="status">Password updated. Other sessions were signed out.</p> : null}
    {params.revocation === "failed" ? <p className="form-error" role="alert">We couldn't sign out every session. Please try again.</p> : null}
    <div className="panel settings-list">
      <div><div><strong>Password</strong><p>Managed by Quincestone identity through Supabase Auth. <Link href="/forgot-password">Start password recovery</Link>.</p></div><span className="status">Recovery available</span></div>
      <div><div><strong>Email verification</strong><p>{session?.email ?? "No email address"}. A verified email is required before you can create, join or open a business workspace.</p></div><span className="status">{session?.emailVerified ? "Verified" : "Not verified"}</span></div>
      <div><div><strong>Sessions</strong><p>Sign out of Quincestone on every device and surface, including Shop and Business OS. Each surface checks the session with Supabase Auth on its next request.</p><form action={signOutEverywhere}><button className="text-button" type="submit">Sign out everywhere</button></form></div><span className="status">Available</span></div>
      <div><div><strong>Multi-factor authentication</strong><p>Authenticator-app enrolment is planned. Businesses that require MFA admit only sessions verified at assurance level 2 (aal2). This session: {session?.aal ?? "aal1"}.</p></div><span className="status muted">Planned</span></div>
    </div>
  </SectionPage>;
}
