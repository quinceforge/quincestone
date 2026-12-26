// The platform JWT check is not an execution authorization check.
// Only the configured, server-held legacy service-role bearer may dispatch.
// A publishable key, user JWT, or apikey header alone is never sufficient.
function trustedBearer(header, key) {
  if (typeof key !== "string" || !key.trim() || typeof header !== "string") return false;
  const expected = "Bearer " + key;
  if (header.length !== expected.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++) {
    difference |= header.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return difference === 0;
}

function response(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function createExecutorHandler({ getServiceRoleKey, execute }) {
  return async (request) => {
    if (request.method !== "POST") return response({ success: false, error: "Method not allowed" }, 405);
    const key = getServiceRoleKey();
    if (!key || !key.trim()) return response({ success: false, error: "Executor unavailable." }, 503);
    if (!trustedBearer(request.headers.get("authorization"), key)) {
      return response({ success: false, error: "Forbidden." }, 403);
    }
    let body;
    try {
      body = await request.json();
    } catch {
      return response({ success: false, error: "Invalid JSON." }, 400);
    }
    const id = typeof body?.actionExecutionId === "string" ? body.actionExecutionId.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return response({ success: false, error: "Valid actionExecutionId is required." }, 400);
    }
    try {
      return response({ success: true, execution: await execute(id) });
    } catch {
      return response({ success: false, error: "Execution failed." }, 500);
    }
  };
}

// Once a provider mutation might have been submitted, absence of a confirmed
// result is not proof of failure. Never automatically retry ambiguous outcomes.
export function classifyExecutionFailure(code, providerAttempted, providerReference) {
  if (providerReference || (providerAttempted && !["GOOGLE_AUTH_FAILED", "GOOGLE_RATE_LIMITED", "GOOGLE_NOT_CONFIGURED"].includes(code))) {
    return { status: "unknown", retryable: false, reconciliation: true };
  }
  if (code === "GOOGLE_UNAVAILABLE") {
    return { status: "unknown", retryable: false, reconciliation: true };
  }
  const retryable = ["GOOGLE_AUTH_FAILED", "GOOGLE_RATE_LIMITED"].includes(code);
  return { status: retryable ? "retryable" : "failed", retryable, reconciliation: false };
}

// A stable provider event identifier is derived from the already-authorized
// execution UUID. It is not a claim that Google has created the event.
export function calendarEventId(executionId) {
  if (typeof executionId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(executionId)) {
    throw new Error("INVALID_EXECUTION_ID");
  }
  return "qs" + executionId.replaceAll("-", "").toLowerCase();
}
