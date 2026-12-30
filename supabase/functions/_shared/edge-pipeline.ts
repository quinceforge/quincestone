import { EdgeIntakeError, edgeIntakeErrorFromSqlState } from "./edge-intake.ts";

type AdminClient = any;

export type EdgePipelineInput = {
  admin: AdminClient;
  workspace: { id: string; name: string; slug?: string };
  message: string;
  customerId?: string | null;
  actorId?: string;
  customerIdentity?: { fullName: string; email: string };
  installationId?: string | null;
  channelSessionId?: string | null;
  idempotencyKey: string;
  source: "app" | "edge_installation";
};

function classify(message: string, offerings: string[] = []) {
  const text = message.toLowerCase();
  const patterns = [
    ["booking_request", /(book|booking|schedule|appointment|availability|meeting|demo)/],
    ["quote_request", /(quote|estimate|pricing|price|cost|proposal)/],
    ["support_request", /(support|issue|problem|broken|not working|help|refund|cancel)/],
    ["service_request", /(service|repair|install|implementation|consult|assessment|audit|build)/],
  ] as const;
  const match = patterns.find(([, pattern]) => pattern.test(text));
  const offeringMatches = offerings.filter((offering) => overlapScore(message, offering) > 0);
  const contextMatch = !match && offeringMatches.length > 0;
  const confidence = match ? 0.91 : contextMatch ? 0.86 : 0.64;
  return {
    primary: match?.[0] ?? (contextMatch ? "service_request" : "general_inquiry"),
    confidence,
    urgency: /(urgent|asap|emergency|immediately|today)/.test(text) ? "high" : "normal",
    entities: {
      emailPresent: /\b[^\s@]+@[^\s@]+\.[^\s@]+\b/.test(message),
      phonePresent: /(?:\+?\d[\d\s().-]{7,}\d)/.test(message),
    },
    ambiguity: confidence < 0.8 ? ["The interaction does not identify a specific business intent yet."] : [],
    clarificationRequired: confidence < 0.8,
    offeringMatches,
  };
}

function overlapScore(message: string, content: string) {
  const words = new Set(message.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3));
  const contentWords = new Set(content.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3));
  let overlap = 0;
  for (const word of words) if (contentWords.has(word)) overlap += 1;
  return overlap;
}

const EXECUTION_VERSION = "edge-workspace-5";
const LEASE_SECONDS = 60;
const RECEIPT_STATES = new Set(["received", "processing", "processed", "failed_retryable", "failed_terminal"]);

type Received = { interaction_id: string; state: string; duplicate: boolean };
type Claimed = { claim_token: string | null; attempt: number; state: string };
type Completed = { state: string; trace_id: string | null; duplicate: boolean };

async function rpc<T>(admin: AdminClient, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.rpc(fn, args);
  if (error) {
    if (fn === "edge_intake_receive_customer" || fn === "edge_intake_receive_app") {
      if (error.code === "QE403") throw new EdgeIntakeError("forbidden", 403);
      if (error.code === "QE422") throw new EdgeIntakeError("invalid_customer_intake", 400);
    }
    throw edgeIntakeErrorFromSqlState(error.code) ?? new Error(`${fn.toUpperCase()}_FAILED`);
  }
  if (Array.isArray(data) && data.length > 1) throw new Error(`${fn.toUpperCase()}_AMBIGUOUS`);
  const row = Array.isArray(data) ? data[0] : data;
  if (row === undefined || row === null) throw new Error(`${fn.toUpperCase()}_EMPTY`);
  if (typeof row !== "object" || Array.isArray(row)) throw new Error(`${fn.toUpperCase()}_INVALID`);
  return row as T;
}

/**
 * Durable intake: receive (idempotent), claim (lease), decide (read-only), complete
 * (one transaction). See docs/06_EDGE_ARCHITECTURE.md for the state machine. A crash at
 * any point leaves either nothing or a resumable job; retrying with the same idempotency
 * key resumes it instead of duplicating traces or reviews.
 */
export async function runEdgePipeline(input: EdgePipelineInput) {
  const { admin, workspace, message, idempotencyKey, source } = input;
  let customerId = input.customerId ?? null;
  const installationId = input.installationId ?? null;
  let received: Received;

  if (source === "app" && (!input.actorId || installationId !== null || input.channelSessionId != null)) {
    throw new EdgeIntakeError("forbidden", 403);
  }
  if (input.customerIdentity) {
    if (source !== "app" || customerId !== null || installationId !== null || input.channelSessionId != null) {
      throw new Error("INVALID_CUSTOMER_INTAKE_BINDING");
    }
    const atomic = await rpc<Received & { customer_id: string }>(admin, "edge_intake_receive_customer", {
      target_workspace_id: workspace.id,
      target_actor_id: input.actorId,
      target_full_name: input.customerIdentity.fullName,
      target_email: input.customerIdentity.email,
      target_idempotency_key: idempotencyKey,
      target_message: message,
    });
    if (typeof atomic.customer_id !== "string" || !atomic.customer_id.trim()) throw new Error("CUSTOMER_RECEIPT_INVALID");
    customerId = atomic.customer_id;
    received = atomic;
  } else if (source === "app") {
    received = await rpc<Received>(admin, "edge_intake_receive_app", {
      target_workspace_id: workspace.id,
      target_actor_id: input.actorId,
      target_idempotency_key: idempotencyKey,
      target_message: message,
      target_customer_id: customerId,
    });
  } else {
    received = await rpc<Received>(admin, "edge_intake_receive", {
      target_workspace_id: workspace.id,
      target_idempotency_key: idempotencyKey,
      target_source: source,
      target_message: message,
      target_installation_id: installationId,
      target_channel_session_id: input.channelSessionId ?? null,
      target_customer_id: customerId,
    });
  }
  if (typeof received.interaction_id !== "string" || !received.interaction_id.trim() || typeof received.duplicate !== "boolean" ||
    !RECEIPT_STATES.has(received.state) || (!received.duplicate && received.state !== "received")) {
    throw new Error("INTAKE_RECEIPT_UNCONFIRMED");
  }
  const interactionId = received.interaction_id;
  const replay = async () => {
    const { data, error } = await admin.from("interactions")
      .select("id, customer_id, trace_id, status, outcome")
      .eq("id", interactionId).eq("workspace_id", workspace.id).maybeSingle();
    // The receipt RPC binds the idempotency key to the resolved customer. A replay
    // must preserve that binding as well as interaction and workspace identity.
    if (error || !data || data.id !== interactionId || data.customer_id !== customerId) throw new Error("INTERACTION_LOOKUP_FAILED");
    return { duplicate: true as const, interaction: data as { id: string; customer_id: string | null; trace_id: string | null; status: string; outcome: unknown } };
  };
  if (received.state === "processed") return replay();

  const claim = await rpc<Claimed>(admin, "edge_intake_claim", {
    target_interaction_id: interactionId, target_workspace_id: workspace.id, lease_seconds: LEASE_SECONDS,
  });
  // A malformed claim cannot authorize processing. Let its lease expire rather than
  // guessing ownership or trying to release an unconfirmed token.
  if (claim.claim_token !== null && (typeof claim.claim_token !== "string" || !claim.claim_token.trim() || claim.state !== "processing" ||
    !Number.isInteger(claim.attempt) || claim.attempt < 1)) {
    throw new Error("INTAKE_CLAIM_UNCONFIRMED");
  }
  if (!claim.claim_token) {
    if (claim.state === "processed") return replay();
    if (claim.state === "processing") throw new EdgeIntakeError("interaction_in_progress", 409);
    throw new EdgeIntakeError("interaction_recovery_required", 409);
  }
  const claimToken = claim.claim_token;

  let decision: Awaited<ReturnType<typeof decide>>;
  let completed: Completed;
  try {
    decision = await decide(admin, workspace, message, source, installationId);
    completed = await rpc<Completed>(admin, "edge_intake_complete", {
      target_interaction_id: interactionId,
      target_claim_token: claimToken,
      target_interaction_status: decision.humanReviewRequired ? "escalated" : "qualified",
      target_trace: decision.trace,
      target_review: decision.review,
    });
    // A successful HTTP/RPC response is not itself proof of durable completion.
    // Unknown or malformed results are retryable reconciliation failures, not receipts.
    // The database's claim-aware failure RPC is a no-op if completion already committed.
    if (completed.state !== "failed_terminal" && (
      completed.state !== "processed" || typeof completed.duplicate !== "boolean" ||
      (!completed.duplicate && completed.trace_id !== `qn_${interactionId}`)
    )) {
      throw new Error("INTAKE_COMPLETION_UNCONFIRMED");
    }
  } catch (error) {
    if (!(error instanceof EdgeIntakeError)) {
      // Release the claim so a retry can resume. If this also fails, the lease expires.
      await admin.rpc("edge_intake_fail", {
        target_interaction_id: interactionId, target_claim_token: claimToken,
        target_error_code: "processing_error", target_retryable: true,
      }).then(() => undefined, () => undefined);
    }
    throw error;
  }
  if (completed.state === "failed_terminal") throw new EdgeIntakeError("installation_unavailable", 404);
  if (completed.duplicate) return replay();
  const { intent, qualification, knowledge, policy, workflow, escalation, actionProposal, outcome } = decision.result;
  return {
    duplicate: false as const,
    trace: {
      traceId: completed.trace_id as string, workspaceId: workspace.id, interactionId, customerId,
      executionVersion: EXECUTION_VERSION, intent, qualification, knowledge, policy, workflow, escalation, actionProposal, outcome,
    },
  };
}

// Deterministic decision from durable workspace context. Read-only: every write happens in
// edge_intake_complete. A failed read fails the attempt (retryable) instead of silently
// deciding without knowledge or policy.
async function decide(admin: AdminClient, workspace: EdgePipelineInput["workspace"], message: string,
  source: EdgePipelineInput["source"], installationId: string | null) {
  const context = await admin.from("workspace_business_context")
    .select("description, offerings, primary_customers, operating_region, website, updated_at")
    .eq("workspace_id", workspace.id).maybeSingle();
  if (context.error) throw new Error("CONTEXT_READ_FAILED");
  const businessContext = context.data ?? null;
  const intent = classify(message, businessContext?.offerings ?? []);
  const qualification = {
    status: intent.clarificationRequired ? "needs_clarification" : "qualified",
    reasonCodes: intent.clarificationRequired ? ["LOW_CONFIDENCE_INTENT"] : [intent.primary.toUpperCase(), ...(intent.offeringMatches.length ? ["BUSINESS_OFFERING_MATCH"] : [])],
    nextRequiredInformation: intent.clarificationRequired ? ["specific request details"] : [],
  };
  const knowledgeRows = await admin.from("knowledge_documents")
    .select("id, title, content, version").eq("workspace_id", workspace.id).eq("status", "active")
    .order("updated_at", { ascending: false }).limit(20);
  if (knowledgeRows.error) throw new Error("KNOWLEDGE_READ_FAILED");
  const knowledge = {
    matches: (knowledgeRows.data ?? []).map((row: any) => ({ ...row, score: overlapScore(message, row.content) }))
      .filter((row: any) => row.score > 0).sort((a: any, b: any) => b.score - a.score).slice(0, 5)
      .map(({ id, title, version, score }: any) => ({ id, title, version, score })),
  };
  const policyRows = await admin.from("policies")
    .select("id, name, description, effect, priority, status").eq("workspace_id", workspace.id)
    .eq("status", "active").order("priority", { ascending: true }).limit(20);
  if (policyRows.error) throw new Error("POLICY_READ_FAILED");
  const policies = policyRows.data ?? [];
  // A full bounded result cannot prove that all active policies were evaluated.
  // Never treat an incomplete policy set as authorization to bypass review.
  const policySetPossiblyIncomplete = policies.length >= 20;
  const strongestEffect = policies.some((p: any) => p.effect === "deny") ? "deny"
    : policies.some((p: any) => p.effect === "constrain") ? "constrain"
    : policies.length === 0 || policySetPossiblyIncomplete || policies.some((p: any) => p.effect === "require_review") ? "require_review" : "allow";
  const policy = {
    source: policies.length ? "workspace" : "system-default",
    decisions: policies.length
      ? [
        ...policies.map((p: any) => ({ id: p.id, result: p.effect, explanation: p.description, priority: p.priority })),
        ...(policySetPossiblyIncomplete ? [{ id: "system-policy-read-boundary-v1", result: "require_review", explanation: "The active policy query reached its evaluation bound; unevaluated policies may require review.", priority: 100 }] : []),
      ]
      : [{ id: "system-human-boundary-v1", result: "require_review", explanation: "No workspace policy has authorized autonomous external side effects; proposed actions remain reviewable.", priority: 100 }],
  };
  const workflowName = intent.primary === "booking_request" ? "booking-intake"
    : intent.primary === "quote_request" ? "quote-intake"
    : intent.primary === "support_request" ? "support-intake"
    : intent.primary === "service_request" ? "service-intake" : "general-inquiry";
  const workflow = { name: workflowName, route: intent.primary, status: qualification.status };
  const consequential = ["booking_request", "quote_request", "support_request"].includes(intent.primary);
  const humanReviewRequired = intent.clarificationRequired || consequential || strongestEffect !== "allow";
  const escalation = {
    required: humanReviewRequired,
    reason: intent.clarificationRequired ? "Low-confidence interpretation" : consequential ? "Proposed action may affect a customer or external system" : strongestEffect !== "allow" ? "Workspace policy requires review or constrains execution" : null,
    priority: intent.urgency === "high" ? "high" : humanReviewRequired ? "normal" : "low",
    safeNextAction: humanReviewRequired ? "Present the proposed next step for human review." : "Record the interaction without external side effects.",
  };
  const actionProposal = {
    kind: humanReviewRequired ? "human_review" : "record_only", execute: false,
    authorizationRequired: consequential, externalSideEffect: false,
    description: humanReviewRequired ? `Review the ${workflowName} proposal before any external action.` : `Record ${workflowName} without external side effects.`,
  };
  const outcome = qualification.status === "needs_clarification"
    ? { status: "needs_information", summary: "More information is required before the business can determine a next step." }
    : humanReviewRequired
      ? { status: "ready_for_review", summary: "The request was received and routed for business review." }
      : { status: "recorded", summary: "The request was received by the business." };
  return {
    humanReviewRequired,
    result: { intent, qualification, knowledge, policy, workflow, escalation, actionProposal, outcome },
    trace: {
      execution_version: EXECUTION_VERSION,
      observed_facts: { source, installationId, messageLength: message.length, messageReceived: true, businessContext: businessContext ? { available: true, description: businessContext.description, offerings: businessContext.offerings, primaryCustomers: businessContext.primary_customers, operatingRegion: businessContext.operating_region, website: businessContext.website, updatedAt: businessContext.updated_at, offeringMatches: intent.offeringMatches } : { available: false, offeringMatches: [] } },
      intent, qualification, policy, workflow, escalation, action_proposal: actionProposal, outcome, duration_ms: 0,
    },
    review: humanReviewRequired
      ? { priority: escalation.priority, reason: escalation.reason ?? "Human review is required by the governed action boundary.", proposed_action: actionProposal }
      : null,
  };
}
