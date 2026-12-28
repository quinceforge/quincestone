import { NextResponse } from "next/server";
import { getWorkspaceSelection } from "../../../../lib/workspace-context";

export async function GET() {
  const selection = await getWorkspaceSelection();
  const headers = { "Cache-Control": "no-store" };
  if (selection.kind === "unavailable") {
    return NextResponse.json(
      { workspaceId: null, selectionRequired: false, error: "Workspace selection is unavailable." },
      { status: 503, headers },
    );
  }

  return NextResponse.json({
    workspaceId: selection.kind === "single" ? selection.context.workspace.id : null,
    selectionRequired: selection.kind === "multiple",
  }, { headers });
}
