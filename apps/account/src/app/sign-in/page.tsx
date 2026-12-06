import { SignInForm } from "@/components/auth-forms";
import { authReturnQuery, callbackErrorMessage, readAuthReturn } from "@/lib/return-to";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SignInPage({ searchParams }: Props) {
  const params = await searchParams;
  const intent = readAuthReturn(params);
  const error = callbackErrorMessage(typeof params.error === "string" ? params.error : null);
  const signedOutEverywhere = params.signed_out === "everywhere";
  return <main className="auth-page"><section className="auth-card">
    <p className="eyebrow">QUINCESTONE ACCOUNT</p><h1>Sign in</h1>
    <p>One Quincestone identity for Shop, Account and your businesses.</p>
    {signedOutEverywhere ? <p className="form-message" role="status">You were signed out on every device.</p> : null}
    <SignInForm intent={{ ...intent, query: authReturnQuery(intent) }} initialError={error} />
    <a className="text-link" href="https://shop.quincestone.com">Continue shopping ↗</a>
  </section></main>;
}
