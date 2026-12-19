import { NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";
import { getCurrentWorkspace } from "../../../../lib/workspace-context";
import { forwardWorkspaceEdge, readWorkspaceIntake, validEdgeIdempotencyKey } from "../../../../lib/edge-workspace-runtime";

const MAX_MESSAGE = 2_000;

export async function POST(request: Request) {
  const parsed = await readWorkspaceIntake(request);
  if (!parsed.ok) return parsed.response;
  const { input, workspace } = parsed;
  const context = await getCurrentWorkspace(workspace);
  if (!context) {
    return NextResponse.json({ error: { code: "unauthorized", message: "An authenticated workspace is required." } }, { status: 401 });
  }

  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (message.length < 3 || message.length > MAX_MESSAGE) {
    return NextResponse.json({ error: { code: "invalid_message", message: "Message must be between 3 and 2,000 characters." } }, { status: 400 });
  }

  const idempotencyKey = input.idempotency_key === undefined ? crypto.randomUUID()
    : typeof input.idempotency_key === "string" ? input.idempotency_key.trim() : null;
  if (!validEdgeIdempotencyKey(idempotencyKey)) {
    return NextResponse.json({ error: { code: "invalid_idempotency_key", message: "The interaction idempotency key is invalid." } }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token || session.user?.id !== context.user.id) {
    return NextResponse.json({ error: { code: "unauthorized", message: "Your session is no longer valid." } }, { status: 401 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!baseUrl || !anonKey) {
    return NextResponse.json({ error: { code: "configuration_error", message: "The intelligence runtime is not configured." } }, { status: 500 });
  }

  return forwardWorkspaceEdge({ baseUrl, anonKey, accessToken: session.access_token,
    workspaceId: context.workspace.id, message, idempotencyKey });
}
