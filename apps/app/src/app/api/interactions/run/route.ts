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
  const context = await getCurrentWorkspace(workspace);
  if (!context) {
    return NextResponse.json({ error: { code: "unauthorized", message: "An authenticated workspace is required." } }, { status: 401 });
  }

  const fullName = typeof input.full_name === "string" ? input.full_name.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";
  const idempotencyKey = input.idempotency_key === undefined ? crypto.randomUUID()
    : typeof input.idempotency_key === "string" ? input.idempotency_key.trim() : null;

  if (fullName.length < 2 || fullName.length > MAX_NAME) {
    return NextResponse.json({ error: { code: "invalid_name", message: "Customer name must be between 2 and 160 characters." } }, { status: 400 });
  }
  if (email.length > MAX_EMAIL || !/^\S+@\S+\.\S+$/.test(email)) {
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

  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token || session.user?.id !== context.user.id) {
    return NextResponse.json({ error: { code: "unauthorized", message: "Your session is no longer valid." } }, { status: 401 });
  }

  let customerId: string;
  const existingCustomer = await supabase
    .from("customers")
    .select("id, full_name")
    .eq("workspace_id", context.workspace.id)
    .eq("email", email)
    .maybeSingle();

  if (existingCustomer.error) {
    return NextResponse.json({ error: { code: "customer_lookup_failed", message: "The customer record could not be loaded." } }, { status: 500 });
  }
  if (existingCustomer.data?.id) {
    customerId = existingCustomer.data.id as string;
    if (existingCustomer.data.full_name !== fullName) {
      const { error: updateError } = await supabase
        .from("customers")
        .update({ full_name: fullName })
        .eq("id", customerId)
        .eq("workspace_id", context.workspace.id);
      if (updateError) {
        return NextResponse.json({ error: { code: "customer_update_failed", message: "The customer record could not be updated." } }, { status: 500 });
      }
    }
  } else {
    const { data: customer, error: customerError } = await supabase
      .from("customers")
      .insert({ workspace_id: context.workspace.id, full_name: fullName, email })
      .select("id")
      .single();

    if (customerError || !customer) {
      if (customerError?.code === "23505") {
        const retry = await supabase
          .from("customers")
          .select("id")
          .eq("workspace_id", context.workspace.id)
          .eq("email", email)
          .maybeSingle();
        if (retry.data?.id) customerId = retry.data.id as string;
        else return NextResponse.json({ error: { code: "customer_create_failed", message: "The customer could not be created." } }, { status: 500 });
      } else {
        return NextResponse.json({ error: { code: "customer_create_failed", message: "The customer could not be created." } }, { status: 500 });
      }
    } else {
      customerId = customer.id as string;
    }
  }

  return forwardWorkspaceEdge({ baseUrl, anonKey, accessToken: session.access_token,
    workspaceId: context.workspace.id, customerId, message, idempotencyKey });
}
