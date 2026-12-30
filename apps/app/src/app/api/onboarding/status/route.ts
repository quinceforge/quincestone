import { NextResponse } from "next/server";
import { getCurrentWorkspaceMembership, WorkspaceUnavailableError } from "@/lib/workspaces";

export async function GET() {
  try {
    const membership = await getCurrentWorkspaceMembership();
    return NextResponse.json({ workspaceId: membership?.workspace_id ?? null });
  } catch (error) {
    if (error instanceof WorkspaceUnavailableError) {
      return NextResponse.json({ error: { code: "workspace_unavailable", message: error.message } }, { status: 503 });
    }
    throw error;
  }
}
