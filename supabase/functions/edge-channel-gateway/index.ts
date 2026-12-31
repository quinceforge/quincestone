import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { runEdgePipeline } from "../_shared/edge-pipeline.ts";
import { EDGE_INTAKE_ERROR_MESSAGES, EdgeIntakeError, normalizeEdgeOrigin, publicEdgeReceipt, readEdgeJson, trustedClientAddress } from "../_shared/edge-intake.ts";

const MAX_MESSAGE = 2000;
// Durable quota per fixed window, enforced atomically by consume_edge_installation_quota.
// Initial values, not tuned against observed traffic.
const QUOTA_WINDOW_SECONDS = 60;
const CLIENT_LIMIT = 20;
const INSTALLATION_LIMIT = 120;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function response(origin: string | null, body: unknown, status = 200, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { "content-type": "application/json", "cache-control": "no-store", vary: "Origin", ...extra };
  if (origin) headers["access-control-allow-origin"] = origin;
  headers["access-control-allow-headers"] = "content-type, x-idempotency-key";
  headers["access-control-allow-methods"] = "POST, OPTIONS";
  headers["access-control-expose-headers"] = "retry-after";
  return new Response(body === null ? null : JSON.stringify(body), { status, headers });
}

async function sha256(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const normalizedOrigin = origin ? normalizeEdgeOrigin(origin) : "";
  const installationKey = new URL(req.url).searchParams.get("installation") ?? "";
  if (!origin || !normalizedOrigin) return response(null, { error: { code: "origin_required", message: "This channel requires an approved website origin." } }, 403);
  if (!UUID.test(installationKey)) return response(null, { error: { code: "invalid_installation", message: "This Edge installation is unavailable." } }, 404);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRole) return response(null, { error: { code: "configuration_error", message: "This channel is temporarily unavailable." } }, 503);
  const admin = createClient(supabaseUrl, serviceRole, { auth: { persistSession: false } });
  const { data: installation } = await admin.from("edge_installations")
    .select("id, workspace_id, status, allowed_origins, configuration")
    .eq("public_installation_key", installationKey).maybeSingle();
  if (!installation || installation.status !== "active") return response(null, { error: { code: "invalid_installation", message: "This Edge installation is unavailable." } }, 404);
  const allowed = (installation.allowed_origins as string[]).map(normalizeEdgeOrigin).includes(normalizedOrigin);
  if (!allowed) return response(null, { error: { code: "origin_not_allowed", message: "This website is not approved for this installation." } }, 403);
  if (req.method === "OPTIONS") return response(normalizedOrigin, null, 204);
  if (req.method !== "POST") return response(normalizedOrigin, { error: { code: "method_not_allowed", message: "Use POST." } }, 405);

  const idempotencyKey = req.headers.get("x-idempotency-key")?.trim() ?? "";
  if (idempotencyKey.length < 16 || idempotencyKey.length > 200) return response(normalizedOrigin, { error: { code: "invalid_idempotency_key", message: "A valid request identifier is required." } }, 400);
  // Only the platform proxy header is trusted; X-Forwarded-For is never read.
  const clientAddress = trustedClientAddress(req.headers) ?? "unattributed";
  const fingerprint = await sha256(`${installation.id}:${clientAddress}`);
  const quota = await admin.rpc("consume_edge_installation_quota", {
    target_installation_id: installation.id, target_fingerprint: fingerprint,
    target_client_limit: CLIENT_LIMIT, target_installation_limit: INSTALLATION_LIMIT, target_window_seconds: QUOTA_WINDOW_SECONDS,
  });
  const decision = Array.isArray(quota.data) ? quota.data[0] : null;
  if (quota.error || !decision) return response(normalizedOrigin, { error: { code: "temporarily_unavailable", message: "This channel is temporarily unavailable." } }, 503);
  if (decision.limited_scope === "installation_unavailable") return response(null, { error: { code: "invalid_installation", message: "This Edge installation is unavailable." } }, 404);
  if (decision.allowed !== true) {
    return response(normalizedOrigin, { error: { code: "rate_limited", message: "Too many requests. Please try again shortly." } }, 429,
      { "retry-after": String(Math.max(1, Number(decision.retry_after_seconds) || QUOTA_WINDOW_SECONDS)) });
  }

  let body: unknown;
  try { body = await readEdgeJson(req); } catch (error) {
    const tooLarge = error instanceof EdgeIntakeError && error.status === 413;
    return response(normalizedOrigin, { error: { code: tooLarge ? "request_too_large" : "invalid_json", message: tooLarge ? "Request is too large." : "Request body must be valid JSON." } }, tooLarge ? 413 : 400);
  }
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const message = typeof input.message === "string" ? input.message.trim() : "";
  const sessionId = typeof input.session_id === "string" ? input.session_id.trim() : null;
  if (message.length < 3 || message.length > MAX_MESSAGE) return response(normalizedOrigin, { error: { code: "invalid_message", message: "Your request must be between 3 and 2,000 characters." } }, 400);
  if (sessionId !== null && (sessionId.length < 16 || sessionId.length > 200)) return response(normalizedOrigin, { error: { code: "invalid_session", message: "The channel session is invalid." } }, 400);

  const { data: workspace } = await admin.from("workspaces").select("id, name, slug").eq("id", installation.workspace_id).maybeSingle();
  if (!workspace) return response(normalizedOrigin, { error: { code: "invalid_installation", message: "This Edge installation is unavailable." } }, 404);
  try {
    const result = await runEdgePipeline({ admin, workspace, message, installationId: installation.id, channelSessionId: sessionId, idempotencyKey, source: "edge_installation" });
    await admin.from("edge_installations").update({ last_activity_at: new Date().toISOString() }).eq("id", installation.id).eq("status", "active");
    const reference = result.duplicate ? result.interaction.id : result.trace.interactionId;
    return response(normalizedOrigin, publicEdgeReceipt(reference, result.duplicate), result.duplicate ? 200 : 201);
  } catch (error) {
    if (error instanceof EdgeIntakeError) {
      if (error.code === "installation_unavailable") return response(null, { error: { code: "invalid_installation", message: EDGE_INTAKE_ERROR_MESSAGES.installation_unavailable } }, 404);
      return response(normalizedOrigin, { error: { code: error.code, message: EDGE_INTAKE_ERROR_MESSAGES[error.code] } }, error.status,
        error.code === "interaction_in_progress" ? { "retry-after": "5" } : {});
    }
    console.error(JSON.stringify({ code: "edge_channel_failed", installationId: installation.id, error: error instanceof Error ? error.message : "unknown" }));
    return response(normalizedOrigin, { error: { code: "submission_failed", message: "The request could not be confirmed. Your text has not been cleared; please retry." } }, 503);
  }
});
