export type EdgeIntakeInput = {
  workspace: string;
  full_name: string;
  email: string;
  message: string;
};

export type EdgeIntakeAttempt = {
  input: EdgeIntakeInput;
  idempotencyKey: string;
};

export function prepareEdgeIntakeAttempt(
  input: EdgeIntakeInput,
  previous: EdgeIntakeAttempt | null,
  createKey: () => string = () => crypto.randomUUID(),
): EdgeIntakeAttempt {
  const normalized = {
    workspace: input.workspace,
    full_name: input.full_name.trim(),
    email: input.email.trim().toLowerCase(),
    message: input.message.trim(),
  };
  if (previous && previous.input.workspace === normalized.workspace
    && previous.input.full_name === normalized.full_name
    && previous.input.email === normalized.email
    && previous.input.message === normalized.message) return previous;

  return { input: normalized, idempotencyKey: createKey() };
}

export type EdgeResult = {
  workspaceId: string;
  traceId: string;
  interactionId: string;
  customerId: string | null;
  executionVersion: string;
  intent: { primary: string; confidence: number; urgency: string };
  qualification: { status: string; reasonCodes: string[]; nextRequiredInformation: string[] };
  policy: { source: string; decisions: Array<{ result: string }> };
  workflow: { name: string; route: string; status: string };
  escalation: { required: boolean };
  actionProposal: { kind: string; execute: false; externalSideEffect: false; authorizationRequired: boolean; description: string };
  outcome: { status: string; summary: string };
};

export type EdgeIntakeResult =
  | { kind: "trace"; trace: EdgeResult }
  | { kind: "receipt"; interactionId: string; traceId: string; status: string };

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}
function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === "string");
}
function traceResult(value: unknown): value is EdgeResult {
  if (!record(value)) return false;
  const { intent, qualification, policy, workflow, escalation, actionProposal, outcome } = value;
  return nonempty(value.workspaceId) && nonempty(value.traceId) && nonempty(value.interactionId)
    && (value.customerId === null || nonempty(value.customerId))
    && nonempty(value.executionVersion)
    && record(intent) && nonempty(intent.primary) && typeof intent.confidence === "number"
    && Number.isFinite(intent.confidence) && intent.confidence >= 0 && intent.confidence <= 1 && nonempty(intent.urgency)
    && record(qualification) && nonempty(qualification.status)
    && strings(qualification.reasonCodes) && strings(qualification.nextRequiredInformation)
    && record(policy) && nonempty(policy.source) && Array.isArray(policy.decisions)
    && policy.decisions.every(decision => record(decision) && nonempty(decision.result))
    && record(workflow) && nonempty(workflow.name) && nonempty(workflow.route) && nonempty(workflow.status)
    && record(escalation) && typeof escalation.required === "boolean"
    && record(actionProposal) && nonempty(actionProposal.kind) && actionProposal.execute === false && actionProposal.externalSideEffect === false
    && typeof actionProposal.authorizationRequired === "boolean"
    && nonempty(actionProposal.description)
    && record(outcome) && nonempty(outcome.status) && nonempty(outcome.summary);
}

const persistedStatuses = new Set(["qualified", "routed", "in_progress", "completed", "escalated"]);

/** Never present partial or malformed runtime responses as confirmation. */
export function parseEdgeIntakeResult(payload: unknown, workspaceId: string): EdgeIntakeResult {
  if (record(payload) && payload.duplicate === false && traceResult(payload.trace) && payload.trace.workspaceId === workspaceId) {
    return { kind: "trace", trace: payload.trace };
  }
  if (record(payload) && payload.duplicate === true && record(payload.interaction)) {
    const { id, trace_id, status } = payload.interaction;
    if (nonempty(id) && nonempty(trace_id) && typeof status === "string" && persistedStatuses.has(status)) {
      return { kind: "receipt", interactionId: id, traceId: trace_id, status };
    }
    throw new Error("The request exists but a completed intake receipt could not be confirmed. Retry the same request without changing its details.");
  }
  throw new Error("The runtime response could not confirm intake. Retry the same request without changing its details.");
}


export type EdgeIntakeFailure = "retry" | "correct" | "review";

/** Only known pre-mutation validation failures can safely unlock input. */
export function classifyEdgeIntakeFailure(status: number, payload: unknown): EdgeIntakeFailure {
  const code = record(payload) && record(payload.error) ? payload.error.code : null;
  const correctionCodes = new Set(["invalid_name", "invalid_email", "invalid_message", "invalid_idempotency_key", "invalid_json", "invalid_workspace"]);
  if (status === 400 && typeof code === "string" && correctionCodes.has(code)) return "correct";
  if (["idempotency_conflict", "interaction_recovery_required", "interaction_failed_terminal", "interaction_terminal_failure", "interaction_not_recoverable"].includes(String(code))) return "review";
  if (status === 409 && code !== "interaction_in_progress") return "review";
  if (status === 401 || status === 403 || status === 404 || status === 415) return "review";
  return "retry";
}

/** Persist only an opaque request reference and its recovery state, never customer details. */
export type EdgeRetryMarker = { key: string; state: "retry" | "review" | "confirmed" };
export function edgeRetryStorageKey(actorId: string, workspaceId: string): string {
  return `quincestone:edge-retry:v1:${encodeURIComponent(actorId)}:${encodeURIComponent(workspaceId)}`;
}
export function encodeEdgeRetryMarker(marker: EdgeRetryMarker): string {
  return `${marker.state}:${marker.key}`;
}
export function parseEdgeRetryMarker(value: string): EdgeRetryMarker | null {
  const match = /^(retry|review|confirmed):([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.exec(value);
  if (!match || !["retry", "review", "confirmed"].includes(match[1])) return null;
  return { state: match[1] as EdgeRetryMarker["state"], key: match[2] };
}

/** A stale completion must not overwrite a different pending request. */
export function updateEdgeRetryMarker(
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem">,
  scope: string,
  expected: string,
  next: EdgeRetryMarker | null,
): boolean {
  if ((storage.getItem(scope) ?? "") !== expected) return false;
  if (next) storage.setItem(scope, encodeEdgeRetryMarker(next));
  else storage.removeItem(scope);
  return true;
}
