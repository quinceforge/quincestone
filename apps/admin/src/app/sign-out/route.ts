import { NextResponse, type NextRequest } from "next/server";
import { createAdminServerClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createAdminServerClient();
    await supabase.auth.signOut();
  } catch {}
  return NextResponse.redirect(new URL("/sign-in", request.url), 303);
}
