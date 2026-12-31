import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function signIn(form: FormData) {
  "use server";
  const email = String(form.get("email") || "").trim();
  const password = String(form.get("password") || "");
  let accepted = false;
  if (email && email.length <= 254 && password && password.length <= 4096) {
    try {
      const client = await createClient();
      const result = await client.auth.signInWithPassword({ email, password });
      accepted = !result.error && !!result.data.session;
    } catch { accepted = false; }
  }
  redirect(accepted ? "/deals" : "/sign-in?failed=1");
}

async function signOut() {
  "use server";
  const client = await createClient();
  const { error } = await client.auth.signOut({ scope: "local" });
  redirect(error ? "/sign-in?failed=1" : "/sign-in");
}

export default async function Access({searchParams}: {searchParams: Promise<{failed?:string}>}) {
  const { failed } = await searchParams;
  let user;
  try { user = (await (await createClient()).auth.getUser()).data.user; }
  catch { return <main className="shell workspace-page"><h1>Account access unavailable</h1><Link href="/sign-in">Try again</Link></main>; }
  return <main className="shell workspace-page">
    <h1>{user ? "Your Deals session" : "Sign in to Deals"}</h1>
    {failed && <p role="alert">We couldn’t confirm the change. Check your account details and try again.</p>}
    {user ? <form action={signOut} className="deal-form">
      <Link href="/deals">Open portfolio</Link>
      <button className="button button-secondary">Sign out of Deals</button>
    </form> : <form action={signIn} className="deal-form">
      <p>Use your existing Quincestone account.</p>
      <label>Email<input autoComplete="username" required name="email" type="email" maxLength={254}/></label>
      <label>Password<input autoComplete="current-password" required name="password" type="password"/></label>
      <button className="button button-primary">Sign in</button>
      <a href="https://app.quincestone.com/forgot-password">Reset your password</a>
    </form>}
  </main>;
}
