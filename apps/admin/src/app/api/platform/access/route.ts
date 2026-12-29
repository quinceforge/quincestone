import { NextResponse } from "next/server";
import { authorityHttpError } from "@/lib/platform-access";
import { PlatformAuthorityError, requirePlatformRole } from "@/lib/platform-authority";

export async function GET() {
  try {
    const authority = await requirePlatformRole("admin");
    return NextResponse.json({
      ok: true,
      authority: "platform-admin",
      userId: authority.user.id,
    });
  } catch (error) {
    const denied = authorityHttpError(error instanceof PlatformAuthorityError ? error.code : "Forbidden");
    return NextResponse.json({ ok: false, error: denied.error }, { status: denied.status });
  }
}
