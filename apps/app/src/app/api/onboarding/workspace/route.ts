import { NextResponse } from "next/server";
import { createWorkspace, WorkspaceUnavailableError } from "@/lib/workspaces";
import { readWorkspaceIntake } from "@/lib/edge-workspace-runtime";

export async function POST(request: Request) {
  const parsed = await readWorkspaceIntake(request);
  if (!parsed.ok) return parsed.response;

  const name = typeof parsed.input.name === "string" ? parsed.input.name : "";
  try {
    const workspaceId = await createWorkspace(name);
    return NextResponse.json({ workspaceId }, { status: 201 });
  } catch (error) {
    if (error instanceof WorkspaceUnavailableError) {
      return NextResponse.json({ error: { code: "workspace_unavailable", message: "Workspace setup is temporarily unavailable. Check your businesses before retrying." } }, { status: 503 });
    }
    // Only exact, locally defined validation and authorization messages are safe.
    const message = error instanceof Error ? error.message : "";
    const expected = [
      ["Authentication required.", 401],
      ["Workspace creation is not authorized for this account.", 403],
      ["Workspace name must be between 2 and 120 characters.", 400],
      ["Workspace name must contain letters or numbers.", 400],
      ["A workspace with that name already exists.", 409],
    ] as const;
    const known = expected.find(([safe]) => safe === message);
    if (known) return NextResponse.json({ error: { code: "workspace_creation_failed", message: known[0] } }, { status: known[1] });

    return NextResponse.json({ error: { code: "workspace_creation_unconfirmed", message: "Workspace creation could not be confirmed. Check your businesses before retrying." } }, { status: 503 });
  }
}
