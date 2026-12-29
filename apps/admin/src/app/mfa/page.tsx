import { redirect } from "next/navigation";
import { mfaErrorMessage, safeAdminPath, withNext } from "@/lib/platform-access";
import { createAdminServerClient } from "@/lib/supabase/server";
import { verifyTotp } from "./actions";
import { TotpEnrolment } from "./totp-enrolment";

export const dynamic = "force-dynamic";

// MFA step-up for Quincestone Admin (Supabase TOTP). Any signed-in identity may enrol or
// verify its own factor; platform authority is still decided by the database.
export default async function MfaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeAdminPath(params.next);
  const addFactor = params.add === "1";
  const error = mfaErrorMessage(params.error);

  const supabase = await createAdminServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(withNext("/sign-in", next));

  const [{ data: assurance }, { data: factors }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ]);
  const stepUpComplete = assurance?.currentLevel === "aal2";
  if (stepUpComplete && !addFactor) redirect(next);
  const verified = factors?.totp ?? [];

  const shell = (title: string, lede: string, body: React.ReactNode) => <main className="auth-page"><section className="auth-card">
    <div className="eyebrow">QUINCESTONE / CONTROL PLANE</div>
    <h1>{title}</h1>
    <p className="lede">{lede}</p>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {body}
    <form action="/sign-out" method="post"><button className="text-button" type="submit">Sign out</button></form>
  </section></main>;

  if (stepUpComplete) {
    return shell("Add a backup authenticator", `You have ${verified.length} verified authenticator${verified.length === 1 ? "" : "s"}. A second one on a separate device is your recovery path if a device is lost.`, <TotpEnrolment next={next} label="Add backup authenticator" />);
  }

  if (verified.length === 0) {
    return shell("Set up multi-factor authentication", "Platform administration requires an authenticator app code on every session. Scan the QR code with an authenticator app, then enter the six-digit code it shows.", <TotpEnrolment next={next} label="Set up authenticator app" />);
  }

  return shell("Verify it is you", "Enter the current six-digit code from your authenticator app to continue.", <form action={verifyTotp} className="auth-form">
    <input type="hidden" name="next" value={next} />
    {verified.length === 1
      ? <input type="hidden" name="factorId" value={verified[0].id} />
      : <label>Authenticator<select name="factorId" defaultValue={verified[0].id}>{verified.map((factor) => <option key={factor.id} value={factor.id}>{factor.friendly_name || "Authenticator app"}</option>)}</select></label>}
    <label>Six-digit code<input required autoFocus name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} /></label>
    <button className="button" type="submit">Verify</button>
  </form>);
}
