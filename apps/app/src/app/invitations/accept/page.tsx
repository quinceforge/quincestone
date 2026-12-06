import Link from "next/link";
import { redirect } from "next/navigation";
import { accountAuthUrl } from "@/lib/auth-return";
import { createClient } from "@/lib/supabase/server";
import { acceptInvitationAction } from "./actions";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Opening the link never accepts by itself: the signed-in person confirms with a
// POST, and the database binds the invitation to their verified email.
export default async function AcceptInvitationPage({ searchParams }: Props) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const error = typeof params.error === "string" ? params.error : null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user && token) redirect(accountAuthUrl(`/invitations/accept?token=${encodeURIComponent(token)}`));
  return <main className="auth"><section className="auth-card">
    <div className="brand">QUINCESTONE</div>
    <div className="eyebrow" style={{ marginTop: 18 }}>Business invitation</div>
    <h1 style={{ fontSize: 30 }}>Join a business</h1>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {token && user ? <>
      <p className="lede">You are signed in as {user.email}. Accepting adds this identity to the inviting business.</p>
      {!user.email_confirmed_at ? <p className="form-error" role="alert">Verify your email address before accepting.</p> : null}
      <form action={acceptInvitationAction}><input type="hidden" name="token" value={token} /><button className="button" type="submit">Accept invitation</button></form>
    </> : <p className="lede">Open the invitation link you received from a business owner.</p>}
    <p><Link href="/account/businesses">Your businesses</Link></p>
  </section></main>;
}
