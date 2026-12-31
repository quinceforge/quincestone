import { describe, expect, it, vi } from "vitest";
import { classifyEdgeIntakeFailure, edgeRetryStorageKey, encodeEdgeRetryMarker, parseEdgeRetryMarker, parseEdgeIntakeResult, prepareEdgeIntakeAttempt, updateEdgeRetryMarker } from "./edge-intake-client";

const input = { workspace: "business-a", full_name: "QA Customer", email: "qa@example.invalid", message: "Request a quote." };
const trace = {
  workspaceId: "workspace-a", traceId: "qn-test", interactionId: "interaction-id", customerId: "customer-id", executionVersion: "edge-workspace-4",
  intent: { primary: "quote_request", confidence: 0.91, urgency: "normal" },
  qualification: { status: "qualified", reasonCodes: ["QUOTE_REQUEST"], nextRequiredInformation: [] },
  policy: { source: "system-default", decisions: [{ result: "require_review" }] },
  workflow: { name: "quote-intake", route: "quote_request", status: "qualified" },
  escalation: { required: true },
  actionProposal: { kind: "human_review", execute: false, externalSideEffect: false, authorizationRequired: true, description: "Review before external action." },
  outcome: { status: "ready_for_review", summary: "Routed to review." },
};

describe("workspace intake retry contract", () => {
  it("reuses the same key for unchanged normalized details, including after an ambiguous failure", () => {
    const createKey = vi.fn().mockReturnValueOnce("request-key-0001").mockReturnValueOnce("request-key-0002");
    const first = prepareEdgeIntakeAttempt(input, null, createKey);
    const retry = prepareEdgeIntakeAttempt({ ...input, full_name: " QA Customer ", email: " QA@EXAMPLE.INVALID ", message: " Request a quote. " }, first, createKey);
    expect(retry).toBe(first);
    expect(createKey).toHaveBeenCalledTimes(1);
    expect(retry.input).toEqual(input);
  });

  it.each([
    { workspace: "business-b" }, { full_name: "Another Customer" }, { email: "other@example.invalid" }, { message: "Another request." },
  ])("allocates a new key only for different input/workspace (%j)", change => {
    const first = prepareEdgeIntakeAttempt(input, null, () => "request-key-0001");
    expect(prepareEdgeIntakeAttempt({ ...input, ...change }, first, () => "request-key-0002").idempotencyKey).toBe("request-key-0002");
  });

  it("accepts a complete new trace without fabricating a result", () => {
    expect(parseEdgeIntakeResult({ duplicate: false, trace }, "workspace-a")).toEqual({ kind: "trace", trace });
  });
  it.each(["qualified", "routed", "in_progress", "completed", "escalated"])("accepts a confirmed persisted replay (%s)", status => {
    expect(parseEdgeIntakeResult({ duplicate: true, interaction: { id: "interaction-id", trace_id: "qn-test", status } }, "workspace-a")).toEqual({
      kind: "receipt", interactionId: "interaction-id", traceId: "qn-test", status,
    });
  });
  it.each(["received", "qualifying", "failed", "unexpected"])("does not confirm a partial/unknown replay (%s)", status => {
    expect(() => parseEdgeIntakeResult({ duplicate: true, interaction: { id: "interaction-id", trace_id: "qn-test", status } }, "workspace-a")).toThrow("could not be confirmed");
  });
  it.each([null, {}, { duplicate: false }, { duplicate: false, trace: { traceId: "qn-test" } },
    { duplicate: false, trace: { ...trace, policy: { source: "system-default", decisions: [{}] } } },
    { duplicate: false, trace: { ...trace, workspaceId: "workspace-b" } },
    { duplicate: false, trace: { ...trace, actionProposal: { ...trace.actionProposal, execute: true } } },
    { duplicate: false, trace: { ...trace, actionProposal: { ...trace.actionProposal, externalSideEffect: true } } },
    { duplicate: true, interaction: { id: "interaction-id", trace_id: null, status: "completed" } },
  ])("fails closed for an invalid success payload (%j)", payload => {
    expect(() => parseEdgeIntakeResult(payload, "workspace-a")).toThrow();
  });
});


describe("uncertain intake recovery", () => {
  it.each([["invalid_name",400], ["invalid_message",400], ["invalid_email",400]])("unlocks only pre-mutation validation errors (%s)", (code,status) => {
    expect(classifyEdgeIntakeFailure(status, { error: { code } })).toBe("correct");
  });
  it.each([["idempotency_conflict",409], ["interaction_recovery_required",503], ["interaction_failed_terminal",409], ["unauthorized",401]])("requires human reconciliation rather than a blind retry (%s)", (code,status) => {
    expect(classifyEdgeIntakeFailure(status, { error: { code } })).toBe("review");
  });
  it.each([["interaction_in_progress",409], ["runtime_unavailable",503], ["intake_unconfirmed",502]])("safely retries the same attempt (%s)", (code,status) => {
    expect(classifyEdgeIntakeFailure(status, { error: { code } })).toBe("retry");
  });
});

describe("tab-scoped intake recovery", () => {
  const key = "11111111-2222-4333-8444-555555555555";
  const otherKey = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const scope = edgeRetryStorageKey("actor-a", "workspace-a");
  function storageFixture() {
    const values = new Map<string, string>();
    return {
      getItem: (name: string) => values.get(name) ?? null,
      setItem: (name: string, value: string) => { values.set(name, value); },
      removeItem: (name: string) => { values.delete(name); },
    };
  }
  it("recovers the opaque reference on return without storing customer details", () => {
    const storage = storageFixture();
    expect(updateEdgeRetryMarker(storage, scope, "", { state: "retry", key })).toBe(true);
    const raw = storage.getItem(scope)!;
    expect(raw).toBe("retry:" + key);
    const restored = parseEdgeRetryMarker(raw)!;
    expect(prepareEdgeIntakeAttempt(input, null, () => restored.key).idempotencyKey).toBe(key);
    expect(raw).not.toContain(input.email);
    expect(raw).not.toContain(input.message);
    expect(raw).not.toContain(input.full_name);
  });
  it("isolates actors and workspaces", () => {
    const storage = storageFixture();
    updateEdgeRetryMarker(storage, scope, "", { state: "retry", key });
    expect(storage.getItem(edgeRetryStorageKey("actor-b", "workspace-a"))).toBeNull();
    expect(storage.getItem(edgeRetryStorageKey("actor-a", "workspace-b"))).toBeNull();
  });
  it.each(["retry", "review", "confirmed"] as const)("restores state %s", state => {
    expect(parseEdgeRetryMarker(encodeEdgeRetryMarker({ state, key }))).toEqual({ state, key });
  });
  it.each(["", "retry:bad", "confirmed:customer@example.invalid", "unknown:" + key, "retry:" + key + ":extra"])("rejects invalid storage (%s)", raw => {
    expect(parseEdgeRetryMarker(raw)).toBeNull();
  });
  it("does not let stale completion overwrite or clear a different request", () => {
    const storage = storageFixture();
    const original = encodeEdgeRetryMarker({ state: "retry", key });
    const replacement = encodeEdgeRetryMarker({ state: "retry", key: otherKey });
    expect(updateEdgeRetryMarker(storage, scope, "", { state: "retry", key })).toBe(true);
    expect(updateEdgeRetryMarker(storage, scope, original, null)).toBe(true);
    expect(updateEdgeRetryMarker(storage, scope, "", { state: "retry", key: otherKey })).toBe(true);
    expect(updateEdgeRetryMarker(storage, scope, original, { state: "confirmed", key })).toBe(false);
    expect(updateEdgeRetryMarker(storage, scope, original, null)).toBe(false);
    expect(storage.getItem(scope)).toBe(replacement);
  });
});
