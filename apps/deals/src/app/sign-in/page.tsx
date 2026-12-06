import { QUINCESTONE_SURFACE_ORIGINS, safeRelativePath } from "@quincestone/types/auth";
import { SignInForm } from "./sign-in-form";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Deals cannot read the .quincestone.com session cookie, so it signs the same
// Quincestone identity in on its own host. Account owns sign-up and recovery.
export default async function SignInPage({ searchParams }: Props) {
  const next = (await searchParams).next;
  const safeNext = safeRelativePath(typeof next === "string" ? next : null, QUINCESTONE_SURFACE_ORIGINS.deals) ?? "/deals";
  return <main className="shell auth-shell">
    <div className="section-kicker">Quincestone identity</div>
    <h1>Sign in to Deals</h1>
    <p className="lead">Use your Quincestone Account email and password.</p>
    <SignInForm next={safeNext} />
    <p><a href={`${QUINCESTONE_SURFACE_ORIGINS.account}/sign-up`}>Create a Quincestone Account</a> · <a href={`${QUINCESTONE_SURFACE_ORIGINS.account}/forgot-password`}>Forgot password?</a></p>
  </main>;
}
