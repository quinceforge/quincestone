import { NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";
import { getCurrentWorkspace } from "../../../../lib/workspace-context";
import { forwardWorkspaceEdge, readWorkspaceIntake, validEdgeIdempotencyKey } from "../../../../lib/edge-workspace-runtime";

const MAX_MESSAGE = 2_000;
const MAX_NAME = 160;
const MAX_EMAIL = 254;

export async function POST(request: Request) {
  const parsed = await readWorkspaceIntake(request);
  if (!parsed.ok) return parsed.response;
  const { input, workspace } = parsed;
  // Named intake must never silently fall back to a different business.
  if (!workspace?.trim()) {
    return NextResponse.json({ error: { code: "invalid_workspace", message: "Select a business before submitting customer intake." } }, { status: 400 });
  }
  const context = await getCurrentWorkspace(workspace);
  if (!context) {
    return NextResponse.json({ error: { code: "unauthorized", message: "An authenticated workspace is required." } }, { status: 401 });
  }

  const fullName = typeof input.full_name === "string" ? input.full_name.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";
  // A server-generated key cannot be recovered by a caller after a lost response.
  const idempotencyKey = typeof input.idempotency_key === "string" ? input.idempotency_key.trim() : null;

  if (fullName.length < 2 || fullName.length > MAX_NAME) {
    return NextResponse.json({ error: { code: "invalid_name", message: "Customer name must be between 2 and 160 characters." } }, { status: 400 });
  }
  if (email.length > MAX_EMAIL || !/^[^@\s]+@[^@\s]+[.][^@\s]+$/.test(email)) {
    return NextResponse.json({ error: { code: "invalid_email", message: "A valid customer email is required." } }, { status: 400 });
  }
  if (message.length < 3 || message.length > MAX_MESSAGE) {
    return NextResponse.json({ error: { code: "invalid_message", message: "Customer request must be between 3 and 2,000 characters." } }, { status: 400 });
  }

  if (!validEdgeIdempotencyKey(idempotencyKey)) {
    return NextResponse.json({ error: { code: "invalid_idempotency_key", message: "The interaction idempotency key is invalid." } }, { status: 400 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!baseUrl || !anonKey) {
    return NextResponse.json({ error: { code: "configuration_error", message: "The intelligence runtime is not configured." } }, { status: 500 });
  }

  // Do not send named intake to an older runtime which would ignore customer details.
  // Enable only after the atomic intake migration and Edge function are verified together.
  if (process.env.EDGE_ATOMIC_CUSTOMER_INTAKE_ENABLED !== "true") {
    return NextResponse.json({ error: { code: "configuration_error", message: "Atomic customer intake is not configured." } }, { status: 503 });
  }

  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token || session.user?.id !== context.user.id) {
    return NextResponse.json({ error: { code: "unauthorized", message: "Your session is no longer valid." } }, { status: 401 });
  }

  return forwardWorkspaceEdge({ baseUrl, anonKey, accessToken: session.access_token,
    workspaceId: context.workspace.id, customer: { full_name: fullName, email }, message, idempotencyKey });
}
