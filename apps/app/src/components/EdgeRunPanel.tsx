"use client";

import { workspaceApiPath } from "@/lib/business-navigation";
import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";
import { classifyEdgeIntakeFailure, edgeRetryStorageKey, encodeEdgeRetryMarker, parseEdgeRetryMarker, parseEdgeIntakeResult, prepareEdgeIntakeAttempt, updateEdgeRetryMarker, type EdgeRetryMarker, type EdgeIntakeAttempt, type EdgeIntakeResult, type EdgeIntakeFailure } from "@/lib/edge-intake-client";

const examples = [
  "I need help with a service request and would like to understand the next step.",
  "Can I book a consultation for next week?",
  "I need a quote for a new project.",
];

const retryEvent = "quincestone-edge-retry";
function subscribeRetry(callback: () => void) {
  window.addEventListener(retryEvent, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(retryEvent, callback);
    window.removeEventListener("storage", callback);
  };
}
function readRetry(scope: string): string {
  try { return window.sessionStorage.getItem(scope) ?? ""; }
  catch { return "unavailable"; }
}
function writeRetry(scope: string, expected: string, next: EdgeRetryMarker | null): boolean {
  try {
    const changed = updateEdgeRetryMarker(window.sessionStorage, scope, expected, next);
    if (changed) window.dispatchEvent(new Event(retryEvent));
    return changed;
  } catch { return false; }
}

export function EdgeRunPanel({ workspace, workspaceId, actorId }: { workspace: string; workspaceId: string; actorId: string }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<EdgeIntakeResult | null>(null);
  const [error, setError] = useState("");
  const [failure, setFailure] = useState<EdgeIntakeFailure | null>(null);
  const [loading, setLoading] = useState(false);

  const retryScope = edgeRetryStorageKey(actorId, workspaceId);
  const stored = useSyncExternalStore(subscribeRetry, () => readRetry(retryScope), () => "loading");
  const saved = parseEdgeRetryMarker(stored);
  const storageBlocked = stored === "loading" || (stored !== "" && !saved);
  const savedBlocked = saved?.state === "review" || saved?.state === "confirmed";
  const pending = useRef<EdgeIntakeAttempt | null>(null);
  const inFlight = useRef(false);

  function startNewRequest() {
    if (inFlight.current) return;
    if (!writeRetry(retryScope, readRetry(retryScope), null)) {
      setError("The saved request reference could not be cleared. No new request was started.");
      return;
    }
    pending.current = null;
    setFullName("");
    setEmail("");
    setMessage("");
    setResult(null);
    setError("");
    setFailure(null);
  }

  async function run() {
    if (inFlight.current || result || failure === "review" || storageBlocked || savedBlocked) return;
    const current = readRetry(retryScope);
    const recovered = parseEdgeRetryMarker(current);
    if ((current !== "" && !recovered) || (recovered && recovered.state !== "retry")) {
      setError("Resolve the saved request before starting another.");
      return;
    }
    // A remounted form must reuse the original reference; re-enter the original details.
    const attempt = prepareEdgeIntakeAttempt({ workspace, full_name: fullName, email, message },
      pending.current?.idempotencyKey === recovered?.key ? pending.current : null,
      () => recovered?.key ?? crypto.randomUUID());
    const marker: EdgeRetryMarker = { state: "retry", key: attempt.idempotencyKey };
    if (!writeRetry(retryScope, current, marker)) {
      setError("The request reference could not be saved. Nothing was submitted.");
      return;
    }
    const expected = encodeEdgeRetryMarker(marker);
    pending.current = attempt;
    inFlight.current = true;
    setLoading(true);
    setError("");
    setFailure(null);
    try {
      const response = await fetch(workspaceApiPath("/api/interactions/run", workspace), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          full_name: attempt.input.full_name,
          email: attempt.input.email,
          message: attempt.input.message,
          idempotency_key: attempt.idempotencyKey,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const disposition = classifyEdgeIntakeFailure(response.status, payload);
        if (disposition === "review") writeRetry(retryScope, expected, { ...marker, state: "review" });
        setFailure(disposition);
        setError(typeof payload?.error?.message === "string" ? payload.error.message : "The intelligence runtime could not confirm intake.");
        return;
      }
      const confirmed = parseEdgeIntakeResult(payload, workspaceId);
      writeRetry(retryScope, expected, { ...marker, state: "confirmed" });
      setResult(confirmed);
      // Re-read the authorized server-rendered interaction list after confirmed intake.
      router.refresh();
    } catch (err) {
      setFailure("retry");
      setError(err instanceof Error ? err.message : "The intelligence runtime is unavailable. Retry the same request.");
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  const trace = result?.kind === "trace" ? result.trace : null;
  const uncertain = failure === "retry" || failure === "review";
  const fieldsLocked = loading || !!result || uncertain || savedBlocked || storageBlocked;
  return (
    <div className="panel" style={{ marginTop: 28 }}>
      <div className="panel-kicker">Real workspace interaction</div>
      <h2>Send a customer request through Edge</h2>
      <p className="empty">This creates or reuses a workspace customer, records the interaction and runs the governed intelligence lifecycle. Consequential actions remain proposals until a human authorizes them.</p>
      {stored !== "loading" && storageBlocked ? <p role="alert">Request recovery is unavailable in this tab. Clear the saved reference or enable session storage before submitting. Check recent interactions before clearing.</p> : null}
      {saved?.state === "retry" && !loading && !result && !uncertain ? <p role="status">An earlier request reference is saved in this tab. Re-enter the original customer details and request to retry it; customer details are not stored in the browser.</p> : null}
      {savedBlocked && !result && !uncertain ? <p role="status">{saved?.state === "confirmed" ? "The previous request was confirmed. Check recent interactions before starting a new request." : "The previous request needs review. Reconcile it against recent interactions before starting another."}</p> : null}
      <div style={{ display: "grid", gap: 12, marginTop: 18 }}>
        <label>Customer name<input value={fullName} disabled={fieldsLocked} maxLength={160} onChange={(event) => setFullName(event.target.value)} placeholder="Customer name" autoComplete="name" /></label>
        <label>Customer email<input value={email} disabled={fieldsLocked} maxLength={254} onChange={(event) => setEmail(event.target.value)} placeholder="customer@example.com" type="email" autoComplete="email" /></label>
        <label>
          <span className="panel-kicker">Customer request</span>
          <textarea value={message} disabled={fieldsLocked} onChange={(event) => setMessage(event.target.value)} maxLength={2000} rows={5} aria-label="Customer request" style={{ width: "100%", resize: "vertical", padding: 12, font: "inherit" }} />
        </label>
      </div>
      <div className="actions" style={{ marginTop: 12 }}>
        {examples.map((example) => (
          <button key={example} className="button secondary" type="button" disabled={fieldsLocked} onClick={() => setMessage(example)}>Use example</button>
        ))}
        <button className="button" type="button" onClick={run} disabled={loading || !!result || failure === "review" || storageBlocked || savedBlocked || fullName.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(email) || message.trim().length < 3}>
          {loading ? "Running Edge…" : failure === "retry" || saved?.state === "retry" ? "Retry request" : "Run Edge"}
        </button>
      </div>
      {error ? <div role="alert" className="empty" style={{ marginTop: 14 }}>
        <p>{error}</p>
        {uncertain ? <p>Intake may already exist. Check recent interactions before starting another request.{failure === "retry" ? " Retrying uses the same request reference." : " This request needs review before retrying."}</p> : null}
      </div> : null}
      {result?.kind === "receipt" ? (
        <div role="status" className="record" style={{ marginTop: 22 }}>
          <div><h2>Request already recorded</h2><p className="empty">The original intake was confirmed. No additional request was created.</p><p className="empty">Interaction {result.interactionId} · Trace {result.traceId} · {result.status}</p></div>
        </div>
      ) : null}
      {trace ? (
        <div style={{ display: "grid", gap: 10, marginTop: 22 }} aria-live="polite">
          <div className="record"><div><div className="panel-kicker">Intent</div><h2>{trace.intent.primary}</h2><p className="empty">Confidence {Math.round(trace.intent.confidence * 100)}% · urgency {trace.intent.urgency}</p></div><div className="record-meta">{trace.executionVersion}</div></div>
          <div className="record"><div><div className="panel-kicker">Qualification</div><h2>{trace.qualification.status}</h2><p className="empty">{trace.qualification.reasonCodes.join(" · ")}</p></div><div className="record-meta">{trace.qualification.nextRequiredInformation.length ? "More information" : "Sufficient"}</div></div>
          <div className="record"><div><div className="panel-kicker">Policy</div><h2>{trace.policy.source}</h2><p className="empty">{trace.policy.decisions.map((decision) => decision.result).join(" · ")}</p></div><div className="record-meta">Governed</div></div>
          <div className="record"><div><div className="panel-kicker">Workflow</div><h2>{trace.workflow.name}</h2><p className="empty">{trace.workflow.route}</p></div><div className="record-meta">{trace.workflow.status}</div></div>
          <div className="record"><div><div className="panel-kicker">Action proposal</div><h2>{trace.actionProposal.kind}</h2><p className="empty">{trace.actionProposal.description}</p></div><div className="record-meta">Proposal only</div></div>
          <div className="record"><div><div className="panel-kicker">Outcome</div><h2>{trace.outcome.status}</h2><p className="empty">{trace.outcome.summary}</p></div><div className="record-meta">{trace.escalation.required ? "Human review" : "Recorded"}</div></div>
          <p className="empty">Trace {trace.traceId} · Interaction {trace.interactionId} · Customer {trace.customerId ?? "not linked"}</p>
        </div>
      ) : null}
      {result || uncertain || saved || (storageBlocked && stored !== "loading") ? <div className="actions"><button className="button secondary" type="button" disabled={loading} onClick={startNewRequest}>{uncertain || saved?.state === "retry" || saved?.state === "review" || storageBlocked ? "Discard saved reference and start another request" : "Start new request"}</button></div> : null}
    </div>
  );
}
