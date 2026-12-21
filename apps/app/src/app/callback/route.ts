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
  // Password recovery is exclusively the provider-verified OTP flow. Old PKCE
  // recovery callbacks must request a new code and never exchange it here.
  if (url.searchParams.get("purpose") === "recovery") {
    return redirectWithinApp(`${authEntryHref("/forgot-password", next)}&error=expired#legacy-account`);
  }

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
  } catch {
    return failed("callback_failed");
  }
  return redirectWithinApp(next);
}
