import { safeAdminPath, signInErrorMessage } from "@/lib/platform-access";
import { signIn } from "./actions";

export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeAdminPath(params.next);
  const error = signInErrorMessage(params.error);
  return <main className="auth-page"><section className="auth-card">
    <div className="eyebrow">QUINCESTONE / CONTROL PLANE</div>
    <h1>Sign in</h1>
    <p className="lede">Internal platform administration. Signing in proves identity only; platform authority also requires an authenticator code and an active platform role.</p>
    <form action={signIn} className="auth-form">
      <input type="hidden" name="next" value={next} />
      <label>Email<input required name="email" type="email" autoComplete="username" /></label>
      <label>Password<input required name="password" type="password" autoComplete="current-password" /></label>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <button className="button" type="submit">Continue</button>
    </form>
    <p className="auth-foot">Forgot your password? Recover it through <a className="text-link" href="https://account.quincestone.com/forgot-password">Quincestone Account</a>.</p>
  </section></main>;
}
