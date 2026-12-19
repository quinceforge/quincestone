import { createClient } from "@/lib/supabase/server";
import { authEntryHref, safeAuthenticatedNext } from "@/lib/auth-return";

function redirectWithinApp(location: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "private, no-store" },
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
  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return failed("callback_failed");
  return redirectWithinApp(recovery ? authEntryHref("/update-password", next) : next);
}
