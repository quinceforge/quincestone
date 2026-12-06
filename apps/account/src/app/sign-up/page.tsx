import { SignUpForm } from "@/components/auth-forms";
import { authReturnQuery, readAuthReturn } from "@/lib/return-to";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SignUpPage({ searchParams }: Props) {
  const intent = readAuthReturn(await searchParams);
  return <main className="auth-page"><section className="auth-card">
    <p className="eyebrow">QUINCESTONE ACCOUNT</p><h1>Create your account</h1>
    <p>One identity for your individual Quincestone relationship. We will ask you to verify your email address.</p>
    <SignUpForm intent={{ ...intent, query: authReturnQuery(intent) }} />
  </section></main>;
}
