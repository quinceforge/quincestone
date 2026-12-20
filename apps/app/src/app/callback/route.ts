import { createClient } from "../../lib/supabase/server";
import { authEntryHref, safeAuthenticatedNext } from "../../lib/auth-return";

function redirectWithinApp(location: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeAuthenticatedNext(url.searchParams.get("next"));
  const recovery = url.searchParams.get("purpose") === "recovery";

  function failed(reason: "missing_callback_code" | "callback_failed") {
    const destination = authEntryHref(recovery ? "/forgot-password" : "/sign-in", next);
    return redirectWithinApp(`${destination}&error=${recovery ? "expired" : reason}`);
  }

  if (!code) return failed("missing_callback_code");
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    // Purpose is a navigation hint only. Both destinations require a verified
    // provider session, and password updates separately check the current user.
    if (error || !data.session || !data.user || data.session.user.id !== data.user.id) {
      return failed("callback_failed");
    }
  } catch {
    return failed("callback_failed");
  }
  return redirectWithinApp(recovery ? authEntryHref("/update-password", next) : next);
}
