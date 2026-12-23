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
  // The framework routes purpose-tagged legacy recovery links to the
  // recovery reissue endpoint. This handler has one authority path only.

  function failed(reason: "missing_callback_code" | "callback_failed") {
    return redirectWithinApp(`${authEntryHref("/sign-in", next)}&error=${reason}#legacy-account`);
  }

  if (!code) return failed("missing_callback_code");
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    // A provider-verified session is required for ordinary sign-in navigation.
    // Recovery OTP validation lives in /verify-recovery, never in this callback.
    if (error || !data.session || !data.user || data.session.user.id !== data.user.id) {
      return failed("callback_failed");
    }
    // Revalidate identity against Supabase Auth rather than trusting only the
    // user object returned alongside the code exchange.
    const { data: verified, error: verificationError } = await supabase.auth.getUser();
    if (verificationError || !verified.user || verified.user.id !== data.session.user.id) {
      return failed("callback_failed");
    }
  } catch {
    return failed("callback_failed");
  }
  return redirectWithinApp(next);
}
