import { NextResponse } from "next/server";
import { parseEdgeIntakeResult } from "./edge-intake-client";

type RuntimeInput = {
  baseUrl: string;
  anonKey: string;
  accessToken: string;
  workspaceId: string;
  message: string;
  idempotencyKey: string;
  customerId?: string;
  customer?: { full_name: string; email: string };
};

export function validEdgeIdempotencyKey(value: unknown): value is string {
  return typeof value === "string" && value.length >= 16 && value.length <= 200;
}

// Only documented runtime error codes and their expected status cross the App boundary.
const runtimeErrors: Record<string, { status: number; message: string }> = {
  unauthorized: { status: 401, message: "Your session could not be verified." },
  forbidden: { status: 403, message: "You are not a member of this workspace." },
  workspace_required: { status: 400, message: "A workspace is required." },
  workspace_not_found: { status: 404, message: "Workspace not found." },
  invalid_customer_intake: { status: 400, message: "The customer request is invalid." },
  customer_not_found: { status: 400, message: "Customer does not belong to this workspace." },
  invalid_message: { status: 400, message: "Customer request must be between 3 and 2,000 characters." },
  invalid_idempotency_key: { status: 400, message: "The interaction idempotency key is invalid." },
  invalid_json: { status: 400, message: "Request body must be valid JSON." },
  request_too_large: { status: 413, message: "Request body is too large." },
  idempotency_conflict: { status: 409, message: "This request identifier cannot be reused." },
  interaction_in_progress: { status: 409, message: "This request is still being processed. Retry with the same reference." },
  interaction_recovery_required: { status: 409, message: "This request has been held for review." },
  installation_unavailable: { status: 404, message: "This Edge installation is unavailable." },
  configuration_error: { status: 500, message: "The intelligence runtime is not configured." },
  runtime_failure: { status: 500, message: "The intelligence runtime could not complete this request." },
};

function safeRuntimeFailure(payload: object, status: number) {
  const error = (payload as { error?: unknown }).error;
  const code = error && typeof error === "object" && "code" in error ? error.code : null;
  const known = typeof code === "string" && Object.hasOwn(runtimeErrors, code) ? runtimeErrors[code] : null;
  if (known && known.status === status) {
    return { status, body: { error: { code, message: known.message } } };
  }
  return { status: 502, body: { error: { code: "invalid_runtime_response", message: "The intelligence runtime could not confirm intake. Retry the same request." } } };
}

export async function forwardWorkspaceEdge(input: RuntimeInput) {
  try {
    const response = await fetch(`${input.baseUrl}/functions/v1/edge-workspace`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        apikey: input.anonKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        workspace_id: input.workspaceId,
        message: input.message,
        idempotency_key: input.idempotencyKey,
        ...(input.customerId ? { customer_id: input.customerId } : {}),
        ...(input.customer ? { customer: input.customer } : {}),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });

    const payload: unknown = await response.json().catch(() => null);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return NextResponse.json({ error: { code: "invalid_runtime_response", message: "The intelligence runtime could not confirm intake. Retry the same request." } }, { status: 502 });
    }
    if (response.ok) {
      try {
        const receipt = parseEdgeIntakeResult(payload, input.workspaceId);
        if (input.customer) {
          const customerId = receipt.kind === "trace" ? receipt.trace.customerId
            : (payload as { interaction?: { customer_id?: unknown } }).interaction?.customer_id;
          if (typeof customerId !== "string" || !customerId) throw new Error("Customer receipt missing");
        }
      } catch {
        return NextResponse.json({ error: { code: "intake_unconfirmed", message: "The runtime could not confirm intake. Retry the same request without changing its details." } }, { status: 502 });
      }
    }
    const retryAfter = response.headers.get("retry-after");
    const headers = retryAfter && /^[0-9]{1,6}$/.test(retryAfter) ? { "retry-after": retryAfter } : undefined;
    if (!response.ok) {
      const failure = safeRuntimeFailure(payload, response.status);
      return NextResponse.json(failure.body, { status: failure.status, headers });
    }
    return NextResponse.json(payload, { status: response.status, headers });
  } catch {
    return NextResponse.json({ error: { code: "runtime_unavailable", message: "The intelligence runtime is unavailable. Retry the same request." } }, { status: 503 });
  }
}

const MAX_JSON_BYTES = 16_384;

export async function readWorkspaceIntake(request: Request): Promise<
  { ok: true; input: Record<string, unknown>; workspace?: string } | { ok: false; response: NextResponse }
> {
  const fail = (status: number, code: string, message: string) => ({
    ok: false as const, response: NextResponse.json({ error: { code, message } }, { status }),
  });
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if ((origin !== null && origin !== url.origin) || (site !== null && site !== "same-origin")) {
    return fail(403, "forbidden_origin", "The request must originate from Quincestone App.");
  }
  if ((request.headers.get("content-type") ?? "").split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    return fail(415, "invalid_content_type", "Request body must be JSON.");
  }
  const selections = url.searchParams.getAll("workspace");
  if (selections.length > 1) return fail(400, "invalid_workspace", "Select one business.");
  if (Number(request.headers.get("content-length") ?? 0) > MAX_JSON_BYTES) {
    return fail(413, "request_too_large", "Request body is too large.");
  }
  if (!request.body) return fail(400, "invalid_json", "Request body must be valid JSON.");
  const reader = request.body.getReader();
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0;
    let content = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_JSON_BYTES) {
        await reader.cancel().catch(() => undefined);
        return fail(413, "request_too_large", "Request body is too large.");
      }
      content += decoder.decode(value, { stream: true });
    }
    content += decoder.decode();
    const input: unknown = JSON.parse(content);
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return fail(400, "invalid_json", "Request body must be a JSON object.");
    }
    return { ok: true, input: input as Record<string, unknown>, workspace: selections[0] };
  } catch {
    return fail(400, "invalid_json", "Request body must be valid JSON.");
  } finally {
    reader.releaseLock();
  }
}
