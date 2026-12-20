"use server";

import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { authorizeAdminEntry, attemptAdminSignOut } from "@/lib/invite-auth";

type EntryState = { error: string };
const denied = { error: "Unable to sign in. Use your invited Quincestone account or contact the platform administrator." };

export async function signInAdmin(_previous: EntryState, formData: FormData): Promise<EntryState> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return denied;
  const jar = await cookies();

  // Keep a newly issued session out of the browser until confirmed role authorization.
  // The client can read buffered cookies during the RPC; denied identities get no new cookies.
  const buffered = new Map<string, { value: string; options: CookieOptions }>();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        const current = new Map(jar.getAll().map(({ name, value }) => [name, value]));
        for (const [name, cookie] of buffered) current.set(name, cookie.value);
        return [...current].map(([name, value]) => ({ name, value }));
      },
      setAll(items) {
        for (const { name, value, options } of items) buffered.set(name, { value, options });
      },
    },
  });

  let newSession = false;
  const allowed = await authorizeAdminEntry(formData.get("email"), formData.get("password"), {
    authenticate: async (email, password) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      newSession = !error && Boolean(data.session);
      return error ? null : data.user;
    },
    isOperator: async (userId) => {
      const { data, error } = await supabase.rpc("is_platform_operator", { target_user: userId });
      return !error && data === true;
    },
    clearSession: async () => {
      // Only revoke an Admin session created during this attempt, never all devices.
      if (newSession) await supabase.auth.signOut({ scope: "local" });
    },
  });

  if (!allowed) return denied;
  // Next.js Server Actions can write cookies; persist only the authorized session.
  for (const [name, { value, options }] of buffered) jar.set(name, value, options);
  redirect("/");
}

export async function signOutAdmin(_previous: EntryState, _formData: FormData): Promise<EntryState> {
  const failed = { error: "Sign-out could not be confirmed. Please try again." };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return failed;
  const jar = await cookies();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) => { for (const { name, value, options } of items) jar.set(name, value, options); },
    },
  });
  if (!(await attemptAdminSignOut(() => supabase.auth.signOut({ scope: "local" })))) return failed;
  redirect("/sign-in");
}
