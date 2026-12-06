import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { accountRedirectTarget, readAuthReturn } from "@/lib/return-to";

// Completes email verification, recovery and sign-in links (PKCE code exchange)
// and returns the person only to an allowlisted destination.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/sign-in?error=missing_callback_code", request.url));
  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/sign-in?error=callback_failed", request.url));
  const target = accountRedirectTarget(readAuthReturn(request.nextUrl.searchParams));
  return NextResponse.redirect(new URL(target, request.url));
}
