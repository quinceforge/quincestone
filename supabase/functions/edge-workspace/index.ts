import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { runEdgePipeline } from "../_shared/edge-pipeline.ts";
import { EDGE_INTAKE_ERROR_MESSAGES, EdgeIntakeError, readEdgeJson } from "../_shared/edge-intake.ts";

const json = (body: unknown, status = 200, extraHeaders: Record<string, string> = {}) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, x-client-info, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS", "access-control-expose-headers": "retry-after", ...extraHeaders } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json(null, 204);
  if (req.method !== "POST") return json({ error: { code: "method_not_allowed", message: "Use POST." } }, 405);
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: { code: "unauthorized", message: "Authentication is required." } }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRole) return json({ error: { code: "configuration_error", message: "The workspace runtime is not configured." } }, 500);
  const admin = createClient(supabaseUrl, serviceRole, { auth: { persistSession: false } });
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData.user) return json({ error: { code: "unauthorized", message: "The session could not be verified." } }, 401);
  let body: unknown;
  try { body = await readEdgeJson(req); } catch (error) {
    const tooLarge = error instanceof EdgeIntakeError && error.status === 413;
    return json({ error: { code: tooLarge ? "request_too_large" : "invalid_json", message: tooLarge ? "Request is too large." : "Request body must be valid JSON." } }, tooLarge ? 413 : 400);
  }
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const workspaceId = typeof input.workspace_id === "string" ? input.workspace_id : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";
  const customerId = typeof input.customer_id === "string" ? input.customer_id : null;
  const idempotencyKey = typeof input.idempotency_key === "string" ? input.idempotency_key.trim() : crypto.randomUUID();
  if (!workspaceId) return json({ error: { code: "workspace_required", message: "A workspace is required." } }, 400);
  if (message.length < 3 || message.length > 2000) return json({ error: { code: "invalid_message", message: "Message must be between 3 and 2,000 characters." } }, 400);
  if (idempotencyKey.length < 16 || idempotencyKey.length > 200) return json({ error: { code: "invalid_idempotency_key", message: "The interaction idempotency key is invalid." } }, 400);
  let customerIdentity: { actorId: string; fullName: string; email: string } | undefined;
  if (Object.hasOwn(input, "customer")) {
    const customer = input.customer;
    if (Object.hasOwn(input, "customer_id") || typeof input.idempotency_key !== "string"
      || !customer || typeof customer !== "object" || Array.isArray(customer)) {
      return json({ error: { code: "invalid_customer_intake", message: EDGE_INTAKE_ERROR_MESSAGES.invalid_customer_intake } }, 400);
    }
    const details = customer as Record<string, unknown>;
    const fullName = typeof details.full_name === "string" ? details.full_name.trim() : "";
    const email = typeof details.email === "string" ? details.email.trim().toLowerCase() : "";
    if (fullName.length < 2 || fullName.length > 160 || email.length > 254 || !/^[^@\s]+@[^@\s]+[.][^@\s]+$/.test(email)) {
      return json({ error: { code: "invalid_customer_intake", message: EDGE_INTAKE_ERROR_MESSAGES.invalid_customer_intake } }, 400);
    }
    customerIdentity = { actorId: userData.user.id, fullName, email };
  }
  const { data: membership } = await admin.from("workspace_members").select("workspace_id").eq("workspace_id", workspaceId).eq("user_id", userData.user.id).maybeSingle();
  if (!membership) return json({ error: { code: "forbidden", message: "You are not a member of this workspace." } }, 403);
  const { data: workspace } = await admin.from("workspaces").select("id, name, slug").eq("id", workspaceId).maybeSingle();
  if (!workspace) return json({ error: { code: "workspace_not_found", message: "Workspace not found." } }, 404);
  if (customerId) {
    const { data: customer } = await admin.from("customers").select("id").eq("id", customerId).eq("workspace_id", workspaceId).maybeSingle();
    if (!customer) return json({ error: { code: "customer_not_found", message: "Customer does not belong to this workspace." } }, 400);
  }
  try {
    return json(await runEdgePipeline({ admin, workspace, message, customerId, customerIdentity, idempotencyKey, source: "app" }));
  } catch (error) {
    if (error instanceof EdgeIntakeError) {
      return json({ error: { code: error.code, message: EDGE_INTAKE_ERROR_MESSAGES[error.code] } }, error.status,
        error.code === "interaction_in_progress" ? { "retry-after": "5" } : {});
    }
    console.error(JSON.stringify({ code: "workspace_edge_failed", error: error instanceof Error ? error.message : "unknown" }));
    return json({ error: { code: "runtime_failure", message: "The workspace intelligence runtime could not complete this request." } }, 500);
  }
});
